import axios from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ProductRepository } from '../../src/di'
import { products } from './fixtures'

vi.mock('axios')
const get = vi.mocked(axios.get)

describe('ProductRepository (Fake Store API)', () => {
  const repo = new ProductRepository()

  beforeEach(() => {
    get.mockReset()
  })

  it('findAll requests /products and returns the body', async () => {
    get.mockResolvedValue({ data: products })
    expect(await repo.findAll()).toEqual(products)
    expect(get).toHaveBeenCalledWith('https://fakestoreapi.com/products')
  })

  it('findById requests /products/:id', async () => {
    get.mockResolvedValue({ data: products[0] })
    expect(await repo.findById(1)).toEqual(products[0])
    expect(get).toHaveBeenCalledWith('https://fakestoreapi.com/products/1')
  })

  it('findById returns null when the request fails', async () => {
    get.mockRejectedValue(new Error('404'))
    expect(await repo.findById(99)).toBeNull()
  })

  it('findByMinRating filters the full list client-side', async () => {
    get.mockResolvedValue({ data: products })
    const ids = (await repo.findByMinRating(4)).map(p => p.id)
    expect(ids).toEqual([1, 3])
  })

  it('findByCategory requests the category endpoint', async () => {
    get.mockResolvedValue({ data: [products[1], products[2]] })
    expect(await repo.findByCategory('clothes')).toHaveLength(2)
    expect(get).toHaveBeenCalledWith('https://fakestoreapi.com/products/category/clothes')
  })

  it('findByCategory encodes the category path segment', async () => {
    get.mockResolvedValue({ data: [] })
    await repo.findByCategory("men's clothing/../x?y")
    expect(get).toHaveBeenCalledWith(
      'https://fakestoreapi.com/products/category/' + encodeURIComponent("men's clothing/../x?y"),
    )
  })
})
