import { beforeEach, describe, expect, it, vi } from 'vitest';
import LocalStorageProductsService from '../src/services/local-storage-products-service';

describe('LocalStorageProductsService', () => {
  let service;

  beforeEach(() => {
    localStorage.clear();
    service = new LocalStorageProductsService();
  });

  it('getAll returns [] when nothing is stored (null in storage)', () => {
    expect(service.getAll()).toEqual([]);
  });

  it('create appends products and does not log', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    service.create({ id: 1, name: 'A', type: 'fashion' });
    service.create({ id: 2, name: 'B', type: 'electronics' });
    expect(service.getAll().map(p => p.id)).toEqual([1, 2]);
    expect(log).not.toHaveBeenCalled();
    log.mockRestore();
  });

  it('deleteAll empties the store', () => {
    service.create({ id: 1, name: 'A', type: 'fashion' });
    service.deleteAll();
    expect(service.getAll()).toEqual([]);
  });

  it('search is case-insensitive substring match', () => {
    service.create({ id: 1, name: 'Red Shirt', type: 'fashion' });
    service.create({ id: 2, name: 'Phone', type: 'electronics' });
    expect(service.search('SHIRT').map(p => p.id)).toEqual([1]);
    expect(service.search('').length).toBe(2);
  });

  it('search treats regex metacharacters literally', () => {
    service.create({ id: 1, name: 'Item (new)', type: 'fashion' });
    service.create({ id: 2, name: 'Other', type: 'fashion' });
    expect(service.search('(new)').map(p => p.id)).toEqual([1]);
    expect(() => service.search('[')).not.toThrow();
    expect(service.search('.*')).toEqual([]);
  });
});
