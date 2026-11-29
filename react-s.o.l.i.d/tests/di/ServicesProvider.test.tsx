import { renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import {
  ProductRepository,
  ProductRepositoryInMemory,
  ServicesProvider,
  useProductRepository,
  useServices,
} from '../../src/di'

describe('ServicesProvider', () => {
  it('provides the default ProductRepository', () => {
    const { result } = renderHook(() => useProductRepository(), {
      wrapper: ({ children }: { children: ReactNode }) => <ServicesProvider>{children}</ServicesProvider>,
    })
    expect(result.current).toBeInstanceOf(ProductRepository)
  })

  it('reuses the same default instance across providers', () => {
    const wrapper = ({ children }: { children: ReactNode }) => <ServicesProvider>{children}</ServicesProvider>
    const a = renderHook(() => useProductRepository(), { wrapper }).result.current
    const b = renderHook(() => useProductRepository(), { wrapper }).result.current
    expect(a).toBe(b)
  })

  it('lets customServices override the repository', () => {
    const inMemory = new ProductRepositoryInMemory()
    const { result } = renderHook(() => useServices(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <ServicesProvider customServices={{ productRepository: inMemory }}>{children}</ServicesProvider>
      ),
    })
    expect(result.current.productRepository).toBe(inMemory)
  })

  it('throws when used outside a provider', () => {
    expect(() => renderHook(() => useServices())).toThrow(
      'useServices must be used within a ServicesProvider',
    )
  })
})
