import { jest } from '@jest/globals';
import { ProductsService } from './products.service';

describe('ProductsService with a mocked PrismaService', () => {
  it('returns the rows of the Product table', async () => {
    const rows = [
      { productId: 1, name: 'Chair', price: 25.5 },
      { productId: 2, name: 'Desk', price: 99 },
    ];
    const findMany = jest.fn<() => Promise<unknown>>();
    findMany.mockResolvedValue(rows);
    const service = new ProductsService({ product: { findMany } } as never);

    await expect(service.findAll()).resolves.toBe(rows);
    expect(findMany).toHaveBeenCalledTimes(1);
  });
});
