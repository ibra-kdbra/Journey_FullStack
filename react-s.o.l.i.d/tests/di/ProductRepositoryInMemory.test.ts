import { beforeEach, describe, expect, it } from 'vitest'
import { ProductRepositoryInMemory } from '../../src/di'
import { products } from './fixtures'

describe('ProductRepositoryInMemory', () => {
  let repo: ProductRepositoryInMemory

  beforeEach(() => {
    repo = new ProductRepositoryInMemory(products)
  })

  it('findAll returns every product', async () => {
    expect(await repo.findAll()).toEqual(products)
  })

  it('findAll returns a copy, so callers cannot mutate the store', async () => {
    const all = await repo.findAll()
    all.pop()
    expect(await repo.findAll()).toHaveLength(3)
  })

  it('findById returns the product or null', async () => {
    expect((await repo.findById(2))?.title).toBe('T-Shirt')
    expect(await repo.findById(99)).toBeNull()
  })

  it('findByMinRating keeps products at or above the threshold', async () => {
    const ids = (await repo.findByMinRating(4)).map(p => p.id)
    expect(ids).toEqual([1, 3])
  })

  it('findByCategory filters by exact category', async () => {
    const ids = (await repo.findByCategory('clothes')).map(p => p.id)
    expect(ids).toEqual([2, 3])
    expect(await repo.findByCategory('nope')).toEqual([])
  })

  it('addProducts and clear change the contents', async () => {
    const empty = new ProductRepositoryInMemory()
    expect(await empty.findAll()).toEqual([])
    empty.addProducts([products[0]])
    expect(await empty.findAll()).toHaveLength(1)
    empty.clear()
    expect(await empty.findAll()).toEqual([])
  })
})
