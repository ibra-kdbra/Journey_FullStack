import {Logger} from "@nestjs/common";
import {OrderService} from "./order.service";
import {ClientEntity} from "../../client/entity/client.entity";
import {ProductEntity} from "../../product/entity/product.entity";
import {OrderEntity} from "../entity/order.entity";
import {OrderProductEntity} from "../entity/order-product.entity";
import {OrderStatusEnum} from "../enum/order-status.enum";
import {OrderProductStatusEnum} from "../enum/order-product-status.enum";

// The service talks to the module level TypeORM data source; replace it with an in-memory fake.
const mockManager = {
    findOne: jest.fn(),
    find: jest.fn(),
    save: jest.fn(),
    update: jest.fn(),
};
// getter: jest.mock is hoisted above the const, so resolve it lazily
jest.mock("../../../util/data-source", () => ({dataSource: {get manager() { return mockManager; }}}));

const makeService = () => {
    const productService = {getAvailableProductInventory: jest.fn()};
    const eventEmitter = {emit: jest.fn()};
    const service = new OrderService(productService as any, eventEmitter as any);
    return {service, productService, eventEmitter};
};

const savedByEntity = (entity: any) =>
    mockManager.save.mock.calls.filter(c => c[0] === entity).map(c => c[1]);

describe("OrderService", () => {
    beforeAll(() => Logger.overrideLogger(false));
    beforeEach(() => {
        Object.values(mockManager).forEach(fn => fn.mockReset());
        mockManager.save.mockImplementation(async (...args: any[]) => args[args.length - 1]);
    });

    describe("getOrderById", () => {
        it("requires an id", async () => {
            const {service} = makeService();
            await expect(service.getOrderById("")).rejects.toThrow("Order ID is required");
            expect(mockManager.findOne).not.toHaveBeenCalled();
        });
    });

    describe("createOrder", () => {
        const line = (overrides: any = {}) => ({productId: "p1", quantity: 2, price: 5, total: 10, ...overrides});
        const dto = (overrides: any = {}) => ({clientId: "c1", orderProducts: [line()], ...overrides}) as any;

        const arrange = (available: number, client: any = {id: "c1"}) => {
            const ctx = makeService();
            ctx.productService.getAvailableProductInventory.mockResolvedValue(available);
            mockManager.findOne.mockImplementation(async (entity: any) => {
                if (entity === ClientEntity) return client;
                if (entity === ProductEntity) return {id: "p1", name: "Widget"};
                return null;
            });
            return ctx;
        };

        it("rejects an empty product list", async () => {
            const {service} = makeService();
            await expect(service.createOrder("u1", dto({orderProducts: []}))).rejects.toThrow("order products cannot be empty");
        });

        it("rejects a missing client id", async () => {
            const {service} = makeService();
            await expect(service.createOrder("u1", dto({clientId: undefined}))).rejects.toThrow("Client ID is required");
        });

        it("rejects a missing user id", async () => {
            const {service} = makeService();
            await expect(service.createOrder("", dto())).rejects.toThrow("User ID is required");
        });

        it("rejects an unknown client and saves nothing", async () => {
            const {service} = arrange(10, null);
            await expect(service.createOrder("u1", dto())).rejects.toThrow("Client not found");
            expect(mockManager.save).not.toHaveBeenCalled();
        });

        it("reserves stock (HOLDING) when enough is available", async () => {
            const {service} = arrange(10);
            await service.createOrder("u1", dto());
            expect(savedByEntity(OrderProductEntity)[0]).toMatchObject({
                status: OrderProductStatusEnum.HOLDING, quantity: 2, price: 5, total: 10, productName: "Widget",
            });
        });

        it("puts the line on WAITING when the quantity exceeds the available stock", async () => {
            const {service} = arrange(1);
            await service.createOrder("u1", dto());
            expect(savedByEntity(OrderProductEntity)[0].status).toBe(OrderProductStatusEnum.WAITING);
        });

        it("still reserves when the quantity equals the available stock", async () => {
            const {service} = arrange(2);
            await service.createOrder("u1", dto());
            expect(savedByEntity(OrderProductEntity)[0].status).toBe(OrderProductStatusEnum.HOLDING);
        });

        it("creates a DRAFT order without dates", async () => {
            const {service} = arrange(10);
            const order = await service.createOrder("u1", dto({note: "hi"}));
            expect(order).toMatchObject({status: OrderStatusEnum.DRAFT, userId: "u1", note: "hi"});
            expect(order.client).toEqual({id: "c1"});
            expect(order.orderProducts).toHaveLength(1);
        });

        it("creates a PROCESSING order when an expected date is given", async () => {
            const {service} = arrange(10);
            const pickup = new Date("2030-01-01");
            const order = await service.createOrder("u1", dto({expectedPickupDate: pickup}));
            expect(order.status).toBe(OrderStatusEnum.PROCESSING);
            expect(order.expectedPickupDate).toBe(pickup);
        });
    });

    describe("cancelOrder", () => {
        const order = (status: OrderStatusEnum) => ({
            id: "o1", status, orderProducts: [{id: "l1", status: OrderProductStatusEnum.HOLDING}],
        });

        it("throws when the order does not exist", async () => {
            const {service} = makeService();
            mockManager.findOne.mockResolvedValue(null);
            await expect(service.cancelOrder("admin", "nope")).rejects.toThrow("Order not found");
        });

        it.each([OrderStatusEnum.DRAFT, OrderStatusEnum.PROCESSING])("cancels a %s order and its lines", async status => {
            const {service} = makeService();
            const o = order(status);
            mockManager.findOne.mockResolvedValue(o);

            const result = await service.cancelOrder("admin", "o1");
            expect(result.status).toBe(OrderStatusEnum.CANCELLED);
            expect(o.orderProducts[0].status).toBe(OrderProductStatusEnum.CANCELLED);
            expect(savedByEntity(OrderProductEntity)).toHaveLength(1);
        });

        it.each([OrderStatusEnum.COMPLETED, OrderStatusEnum.DELIVERED])("does not cancel a %s order", async status => {
            const {service} = makeService();
            const o = order(status);
            mockManager.findOne.mockResolvedValue(o);

            const result = await service.cancelOrder("admin", "o1");
            expect(result.status).toBe(status);
            expect(o.orderProducts[0].status).toBe(OrderProductStatusEnum.HOLDING);
        });
    });

    describe("updateOrderStatus", () => {
        const makeOrder = () => ({
            id: "o1",
            status: OrderStatusEnum.PROCESSING,
            orderProducts: [{id: "l1", quantity: 3, status: OrderProductStatusEnum.HOLDING, product: {id: "p1", stockQuantity: 10}}],
        });

        it("throws when the order does not exist", async () => {
            const {service} = makeService();
            mockManager.findOne.mockResolvedValue(null);
            await expect(service.updateOrderStatus("nope", {orderProductId: "l1", status: OrderProductStatusEnum.DELIVERED}))
                .rejects.toThrow("Order not found");
        });

        it("delivering a line decrements stock, emits product.exported and completes a single-line order", async () => {
            const {service, eventEmitter} = makeService();
            const order = makeOrder();
            mockManager.findOne.mockResolvedValue(order);

            await service.updateOrderStatus("o1", {orderProductId: "l1", status: OrderProductStatusEnum.DELIVERED});

            expect(order.orderProducts[0].status).toBe(OrderProductStatusEnum.DELIVERED);
            expect(order.orderProducts[0].product.stockQuantity).toBe(7);
            expect(savedByEntity(ProductEntity)[0].stockQuantity).toBe(7);
            expect(eventEmitter.emit).toHaveBeenCalledWith("product.exported", expect.objectContaining({quantity: 3}));
            expect(order.status).toBe(OrderStatusEnum.COMPLETED);
            expect(savedByEntity(OrderEntity)).toHaveLength(1);
        });

        it("a non-delivery status change leaves stock and the order status alone", async () => {
            const {service, eventEmitter} = makeService();
            const order = makeOrder();
            mockManager.findOne.mockResolvedValue(order);

            await service.updateOrderStatus("o1", {orderProductId: "l1", status: OrderProductStatusEnum.CONFIRMED});

            expect(order.orderProducts[0].status).toBe(OrderProductStatusEnum.CONFIRMED);
            expect(order.orderProducts[0].product.stockQuantity).toBe(10);
            expect(eventEmitter.emit).not.toHaveBeenCalled();
            expect(order.status).toBe(OrderStatusEnum.PROCESSING);
            expect(savedByEntity(OrderEntity)).toHaveLength(0);
        });

        it("delivering one line of a multi-line order does not complete the order", async () => {
            const {service} = makeService();
            const order = makeOrder();
            order.orderProducts.push({id: "l2", quantity: 1, status: OrderProductStatusEnum.HOLDING, product: {id: "p2", stockQuantity: 5}});
            mockManager.findOne.mockResolvedValue(order);

            await service.updateOrderStatus("o1", {orderProductId: "l1", status: OrderProductStatusEnum.DELIVERED});

            expect(order.status).toBe(OrderStatusEnum.PROCESSING);
            expect(savedByEntity(OrderEntity)).toHaveLength(0);
        });

        it("completes the order once the last line is delivered", async () => {
            const {service} = makeService();
            const order = makeOrder();
            order.orderProducts[0].status = OrderProductStatusEnum.DELIVERED;
            order.orderProducts.push({id: "l2", quantity: 1, status: OrderProductStatusEnum.HOLDING, product: {id: "p2", stockQuantity: 5}});
            mockManager.findOne.mockResolvedValue(order);

            await service.updateOrderStatus("o1", {orderProductId: "l2", status: OrderProductStatusEnum.DELIVERED});

            expect(order.status).toBe(OrderStatusEnum.COMPLETED);
        });

        it("only touches the line that was addressed", async () => {
            const {service} = makeService();
            const order = makeOrder();
            order.orderProducts.push({id: "l2", quantity: 1, status: OrderProductStatusEnum.HOLDING, product: {id: "p2", stockQuantity: 5}});
            mockManager.findOne.mockResolvedValue(order);

            await service.updateOrderStatus("o1", {orderProductId: "l2", status: OrderProductStatusEnum.CONFIRMED});

            expect(order.orderProducts[0].status).toBe(OrderProductStatusEnum.HOLDING);
            expect(order.orderProducts[1].status).toBe(OrderProductStatusEnum.CONFIRMED);
        });
    });

    describe("updateOrderInfo", () => {
        it("throws when the order does not exist", async () => {
            const {service} = makeService();
            mockManager.findOne.mockResolvedValue(null);
            await expect(service.updateOrderInfo("nope", {note: "x"} as any)).rejects.toThrow("Order not found");
        });

        it("applies only the provided fields", async () => {
            const {service} = makeService();
            const order: any = {id: "o1", note: "old", expectedPickupDate: new Date("2030-01-01")};
            mockManager.findOne.mockResolvedValue(order);

            await service.updateOrderInfo("o1", {note: "new"} as any);

            expect(order.note).toBe("new");
            expect(order.expectedPickupDate).toEqual(new Date("2030-01-01"));
        });
    });
});
