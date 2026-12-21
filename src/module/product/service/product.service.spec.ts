import {Logger, NotFoundException} from "@nestjs/common";
import {ProductService} from "./product.service";
import {ProductEntity} from "../entity/product.entity";
import {OrderProductEntity} from "../../order/entity/order-product.entity";
import {OrderEntity} from "../../order/entity/order.entity";
import {OrderProductStatusEnum} from "../../order/enum/order-product-status.enum";

// The service talks to the module level TypeORM data source; replace it with an in-memory fake.
const mockManager = {
    findOne: jest.fn(),
    find: jest.fn(),
    findAndCount: jest.fn(),
    save: jest.fn(async (...args: any[]) => args[args.length - 1]),
    sum: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    exists: jest.fn(),
};
// getter: jest.mock is hoisted above the const, so resolve it lazily
jest.mock("../../../util/data-source", () => ({dataSource: {get manager() { return mockManager; }}}));

const makeService = () => {
    const eventEmitter = {emit: jest.fn()};
    const service = new ProductService({} as any, eventEmitter as any);
    return {service, eventEmitter};
};

const product = (overrides: Partial<ProductEntity> = {}) =>
    ({id: "p1", name: "Widget", price: 5, stockQuantity: 10, ...overrides}) as ProductEntity;

describe("ProductService", () => {
    beforeAll(() => Logger.overrideLogger(false));

    beforeEach(() => {
        Object.values(mockManager).forEach(fn => (fn as jest.Mock).mockClear());
        mockManager.save.mockImplementation(async (...args: any[]) => args[args.length - 1]);
    });

    describe("getAvailableProductInventory", () => {
        it("is stock minus waiting and holding quantities", async () => {
            const {service} = makeService();
            mockManager.findOne.mockResolvedValue({stockQuantity: 10});
            mockManager.find.mockResolvedValue([]);
            mockManager.sum.mockResolvedValue(3);

            expect(await service.getAvailableProductInventory("p1")).toBe(7);
            const [entity, column, where] = mockManager.sum.mock.calls[0];
            expect(entity).toBe(OrderProductEntity);
            expect(column).toBe("quantity");
            expect(where.product).toEqual({id: "p1"});
        });

        it("treats a null sum (no reservations) as zero", async () => {
            const {service} = makeService();
            mockManager.findOne.mockResolvedValue({stockQuantity: 4});
            mockManager.find.mockResolvedValue([]);
            mockManager.sum.mockResolvedValue(null);

            expect(await service.getAvailableProductInventory("p1")).toBe(4);
        });

        it("is 0 for an unknown product", async () => {
            const {service} = makeService();
            mockManager.findOne.mockResolvedValue(null);
            mockManager.find.mockResolvedValue([]);
            mockManager.sum.mockResolvedValue(0);

            expect(await service.getAvailableProductInventory("missing")).toBe(0);
        });

        it("can go negative when more is reserved than in stock", async () => {
            const {service} = makeService();
            mockManager.findOne.mockResolvedValue({stockQuantity: 2});
            mockManager.find.mockResolvedValue([]);
            mockManager.sum.mockResolvedValue(5);

            expect(await service.getAvailableProductInventory("p1")).toBe(-3);
        });
    });

    describe("inventory sums", () => {
        it.each(["getHoldingProductInventory", "getWaitingProductInventory", "getConfirmedProductInventory"] as const)(
            "%s defaults to 0 when nothing matches",
            async method => {
                const {service} = makeService();
                mockManager.sum.mockResolvedValue(null);
                expect(await service[method]("p1")).toBe(0);
            });

        it("getHoldingProductInventory filters on HOLDING", async () => {
            const {service} = makeService();
            mockManager.sum.mockResolvedValue(6);
            expect(await service.getHoldingProductInventory("p1")).toBe(6);
            expect(mockManager.sum.mock.calls[0][2].status).toBe(OrderProductStatusEnum.HOLDING);
        });
    });

    describe("stock updates", () => {
        it("updateStockQuantity subtracts the consumed quantity", async () => {
            const {service} = makeService();
            mockManager.findOne.mockResolvedValue(product({stockQuantity: 10}));
            mockManager.sum.mockResolvedValue(0);

            const saved = await service.updateStockQuantity("p1", 4);
            expect(saved.stockQuantity).toBe(6);
            expect(mockManager.save).toHaveBeenCalledTimes(1);
        });

        it("updateProductStockQuantity adds stock, emits an import event and saves", async () => {
            const {service, eventEmitter} = makeService();
            mockManager.findOne.mockResolvedValue(product({stockQuantity: 10}));
            mockManager.sum.mockResolvedValue(0);
            mockManager.find.mockResolvedValue([]);

            await service.updateProductStockQuantity("p1", {quantity: 5} as any);

            expect(eventEmitter.emit).toHaveBeenCalledWith("product.imported", expect.objectContaining({quantity: 5}));
            const savedProduct = mockManager.save.mock.calls.find(c => c[0] === ProductEntity)![1];
            expect(savedProduct.stockQuantity).toBe(15);
        });

        it("promotes waiting order lines to HOLDING while the new stock covers them", async () => {
            const {service} = makeService();
            mockManager.findOne.mockResolvedValue(product({stockQuantity: 0}));
            mockManager.sum.mockResolvedValue(0);
            const waiting = [
                {id: "o1", quantity: 3, status: OrderProductStatusEnum.WAITING},
                {id: "o2", quantity: 4, status: OrderProductStatusEnum.WAITING},
            ];
            mockManager.find.mockResolvedValue(waiting);

            await service.updateProductStockQuantity("p1", {quantity: 10} as any);

            expect(waiting.map(w => w.status)).toEqual([OrderProductStatusEnum.HOLDING, OrderProductStatusEnum.HOLDING]);
        });

        it("promotes a waiting line when the new stock covers it exactly", async () => {
            const {service} = makeService();
            mockManager.findOne.mockResolvedValue(product({stockQuantity: 0}));
            mockManager.sum.mockResolvedValue(0);
            const waiting = [{id: "o1", quantity: 5, status: OrderProductStatusEnum.WAITING}];
            mockManager.find.mockResolvedValue(waiting);

            await service.updateProductStockQuantity("p1", {quantity: 5} as any);

            expect(waiting[0].status).toBe(OrderProductStatusEnum.HOLDING);
        });

        it("leaves waiting lines that the new stock cannot cover as WAITING", async () => {
            const {service} = makeService();
            mockManager.findOne.mockResolvedValue(product({stockQuantity: 0}));
            mockManager.sum.mockResolvedValue(0);
            const waiting = [
                {id: "o1", quantity: 3, status: OrderProductStatusEnum.WAITING},
                {id: "o2", quantity: 4, status: OrderProductStatusEnum.WAITING},
            ];
            mockManager.find.mockResolvedValue(waiting);

            await service.updateProductStockQuantity("p1", {quantity: 4} as any);

            expect(waiting.map(w => w.status)).toEqual([OrderProductStatusEnum.HOLDING, OrderProductStatusEnum.WAITING]);
        });
    });

    describe("price and product information", () => {
        it("updateProductPrice sets the new price", async () => {
            const {service} = makeService();
            mockManager.findOne.mockResolvedValue(product({price: 5}));
            mockManager.sum.mockResolvedValue(0);

            const saved = await service.updateProductPrice("p1", {price: 9.5} as any);
            expect(saved.price).toBe(9.5);
        });

        it("updateProductPrice keeps the price when none is given", async () => {
            const {service} = makeService();
            mockManager.findOne.mockResolvedValue(product({price: 5}));
            mockManager.sum.mockResolvedValue(0);

            const saved = await service.updateProductPrice("p1", {} as any);
            expect(saved.price).toBe(5);
        });

        it("updateProductInformationById only changes provided fields", async () => {
            const {service} = makeService();
            mockManager.findOne.mockResolvedValue(product({name: "Old", description: "keep"}));
            mockManager.sum.mockResolvedValue(0);

            const saved = await service.updateProductInformationById("p1", {productName: "New"} as any);
            expect(saved.name).toBe("New");
            expect(saved.description).toBe("keep");
        });
    });

    describe("create and delete", () => {
        it("createProduct maps the DTO onto the entity", async () => {
            const {service} = makeService();
            const saved = await service.createProduct({
                productName: "Widget", description: "d", categoryType: "FOOD", price: 3, quantity: 12, unit: "box",
                photoUrl: "u", currency: "HKD",
            } as any);

            expect(saved).toMatchObject({name: "Widget", description: "d", category: "FOOD", price: 3, stockQuantity: 12, unit: "box", currency: "HKD"});
        });

        it("createProducts rejects an empty list without touching the database", async () => {
            const {service} = makeService();
            await expect(service.createProducts([])).rejects.toThrow("No product to create");
            expect(mockManager.save).not.toHaveBeenCalled();
        });

        it("createProducts saves every product in one call", async () => {
            const {service} = makeService();
            await service.createProducts([
                {productName: "A", quantity: 1}, {productName: "B", quantity: 2},
            ] as any);
            expect(mockManager.save).toHaveBeenCalledTimes(1);
            expect(mockManager.save.mock.calls[0][1].map((p: any) => p.name)).toEqual(["A", "B"]);
        });

        it("deleteProduct is a soft delete (sets inactiveAt)", async () => {
            const {service} = makeService();
            mockManager.findOne.mockResolvedValue(product());
            mockManager.sum.mockResolvedValue(0);

            const saved = await service.deleteProduct("p1");
            expect(saved.inactiveAt).toBeInstanceOf(Date);
            expect(mockManager.delete).not.toHaveBeenCalled();
        });
    });

    describe("getAllInventory", () => {
        it("returns seven finite numbers and derives available stock from stock minus exported", async () => {
            const {service} = makeService();
            // call order: imported, exported, total stock, waiting, holding, confirmed+delivered, cancelled
            [2, 3, 20, 4, 5, 6, 7].forEach(v => mockManager.sum.mockResolvedValueOnce(v));

            const result = await service.getAllInventory();

            expect(result).toEqual([2, 3, 17, 4, 5, 6, 7]);
            expect(result.every(Number.isFinite)).toBe(true);
        });

        it("floors available stock at 0 and treats null sums as 0", async () => {
            const {service} = makeService();
            mockManager.sum.mockResolvedValue(null);
            expect(await service.getAllInventory()).toEqual([0, 0, 0, 0, 0, 0, 0]);
        });
    });

    describe("unknown products and persisted entities", () => {
        it("getProductById throws NotFoundException for an unknown id", async () => {
            const {service} = makeService();
            mockManager.findOne.mockResolvedValue(null);
            await expect(service.getProductById("nope")).rejects.toBeInstanceOf(NotFoundException);
        });

        it.each([
            ["updateProductInformationById", (s: ProductService) => s.updateProductInformationById("nope", {} as any)],
            ["updateProductPrice", (s: ProductService) => s.updateProductPrice("nope", {price: 1} as any)],
            ["updateProductStockQuantity", (s: ProductService) => s.updateProductStockQuantity("nope", {quantity: 1} as any)],
            ["updateStockQuantity", (s: ProductService) => s.updateStockQuantity("nope", 1)],
            ["deleteProduct", (s: ProductService) => s.deleteProduct("nope")],
            ["getProductOrder", (s: ProductService) => s.getProductOrder("nope", {} as any)],
        ])("%s throws NotFoundException instead of a TypeError", async (_name, call) => {
            const {service} = makeService();
            mockManager.findOne.mockResolvedValue(null);
            await expect(call(service)).rejects.toBeInstanceOf(NotFoundException);
            expect(mockManager.save).not.toHaveBeenCalled();
        });

        it("updates save the entity that was loaded, not the enriched response object", async () => {
            // TypeORM refuses plain objects ("given value must be instance of entity class").
            const {service} = makeService();
            const loaded = product();
            mockManager.findOne.mockResolvedValue(loaded);
            mockManager.sum.mockResolvedValue(2);

            await service.updateProductPrice("p1", {price: 9} as any);
            await service.deleteProduct("p1");

            for (const call of mockManager.save.mock.calls) {
                const saved = call[call.length - 1];
                expect(saved).toBe(loaded);
                expect(saved).not.toHaveProperty("totalHoldingQuantity");
            }
        });
    });

    describe("getProductOrder", () => {
        it("lists non-draft orders containing the product, paginated", async () => {
            const {service} = makeService();
            mockManager.findOne.mockResolvedValue(product());
            mockManager.findAndCount.mockResolvedValue([[{id: "o1"}], 11]);

            const res: any = await service.getProductOrder("p1", {page: 2, limit: 5, sortBy: "bogus"} as any);

            const [entity, options] = mockManager.findAndCount.mock.calls[0];
            expect(entity).toBe(OrderEntity);
            expect(options.where.orderProducts).toEqual({product: {id: "p1"}});
            expect(options).toMatchObject({skip: 5, take: 5, order: {createdAt: "DESC"}});
            expect(res).toMatchObject({docs: [{id: "o1"}], page: 2, totalDocs: 11, totalPages: 3, hasNextPage: true, hasPrevPage: true});
        });
    });
});
