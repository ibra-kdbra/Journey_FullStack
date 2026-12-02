import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ProductListDemo, ProductRepositoryInMemory, ServicesProvider } from '../../src/di'
import { products } from './fixtures'

describe('ProductListDemo', () => {
  it('renders products from the injected repository', async () => {
    render(
      <ServicesProvider customServices={{ productRepository: new ProductRepositoryInMemory([...products]) }}>
        <ProductListDemo />
      </ServicesProvider>,
    )
    expect(await screen.findByText(new RegExp(products[0].title))).toBeTruthy()
  })
})
