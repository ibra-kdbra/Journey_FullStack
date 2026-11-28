import { jest } from '@jest/globals';
import { OrdersService } from './orders.service';
import { OrdersService as LspOrdersService } from '../../LSP/orders/orders.service';

describe('OrdersService (SRP) with a mocked PrismaService', () => {
  it('persists the order through prisma and returns it', async () => {
    const created = { orderId: 1, totalPrice: 0 };
    const create = jest.fn<(args: unknown) => Promise<unknown>>();
    create.mockResolvedValue(created);
    const service = new OrdersService({ order: { create } } as never);
    const data = { products: { connect: [{ productId: 2 }] } };

    await expect(service.submitOrder(data)).resolves.toBe(created);
    expect(create).toHaveBeenCalledWith({ data });
  });
});

describe('OrdersService (LSP) with a mocked PrismaService', () => {
  it('looks the order up by id', async () => {
    const found = { orderId: 5, totalPrice: 10 };
    const findFirst = jest.fn<(args: unknown) => Promise<unknown>>();
    findFirst.mockResolvedValue(found);
    const service = new LspOrdersService({ order: { findFirst } } as never);

    await expect(service.findOne(5)).resolves.toBe(found);
    expect(findFirst).toHaveBeenCalledWith({ where: { orderId: 5 } });
  });
});
