import type { Product } from '../../src/di'

export const products: Product[] = [
  { id: 1, title: 'Backpack', price: 10, rating: { rate: 4.5, count: 10 }, image: 'a.png', category: 'bags', description: 'a' },
  { id: 2, title: 'T-Shirt', price: 5, rating: { rate: 3.0, count: 20 }, image: 'b.png', category: 'clothes', description: 'b' },
  { id: 3, title: 'Jacket', price: 50, rating: { rate: 4.0, count: 5 }, image: 'c.png', category: 'clothes', description: 'c' },
]
