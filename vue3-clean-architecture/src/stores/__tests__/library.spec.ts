import { describe, it, expect } from 'vitest'
import { createApp } from 'vue'
import { createPinia } from 'pinia'

import { containerKey, type Container } from '@/application/container'
import { Member } from '@/domain/entities/member'
import { BorrowBook } from '@/domain/usecases/borrow-book'
import { ReturnBook } from '@/domain/usecases/return-book'
import { ListCatalogue } from '@/domain/usecases/list-catalogue'
import { ListMemberLoans } from '@/domain/usecases/list-member-loans'
import { InMemoryBookRepository } from '@/infrastructure/in-memory/in-memory-book-repository'
import { InMemoryLoanRepository } from '@/infrastructure/in-memory/in-memory-loan-repository'
import { FixedClock } from '@/infrastructure/system-clock'
import { SequentialIdGenerator } from '@/infrastructure/id-generator'
import { useLibraryStore } from '../library'

function testContainer(overrides: Partial<Container> = {}, allowance = 2): Container {
  const books = new InMemoryBookRepository([
    { id: 'single', title: 'Only Copy', author: 'A', totalCopies: 1 },
    { id: 'double', title: 'Two Copies', author: 'B', totalCopies: 2 },
  ])
  const loans = new InMemoryLoanRepository()
  const clock = new FixedClock(new Date('2026-01-01T00:00:00Z'))
  return {
    borrowBook: new BorrowBook(books, loans, clock, new SequentialIdGenerator()),
    returnBook: new ReturnBook(loans, clock),
    listCatalogue: new ListCatalogue(books, loans),
    listMemberLoans: new ListMemberLoans(loans, books, clock),
    currentMember: Member.create({ id: 'member-1', name: 'Ada', loanAllowance: allowance }),
    ...overrides,
  }
}

function storeWith(container: Container) {
  const app = createApp({})
  app.provide(containerKey, container)
  app.use(createPinia())
  return app.runWithContext(() => useLibraryStore())
}

describe('library store', () => {
  it('uses the injected container, with its fixed clock and ids', async () => {
    const store = storeWith(testContainer())

    await store.refresh()
    await store.borrow('single')

    expect(store.member.name).toBe('Ada')
    expect(store.loans).toHaveLength(1)
    expect(store.loans[0].loan.id).toBe('loan-1')
    expect(store.loans[0].loan.borrowedAt).toEqual(new Date('2026-01-01T00:00:00Z'))
  })

  it('throws a clear error when no container was provided', () => {
    const app = createApp({})
    app.use(createPinia())
    expect(() => app.runWithContext(() => useLibraryStore())).toThrow(/No container provided/)
  })

  it('turns a DomainError into a message and refreshes nothing', async () => {
    const store = storeWith(testContainer())

    await store.borrow('missing')

    expect(store.error).toMatch(/missing/i)
    store.dismissError()
    expect(store.error).toBeNull()
  })

  it('clears a previous error on the next successful action', async () => {
    const store = storeWith(testContainer())

    await store.borrow('missing')
    expect(store.error).not.toBeNull()
    await store.borrow('double')

    expect(store.error).toBeNull()
    expect(store.loans).toHaveLength(1)
  })

  it('rethrows errors that are not DomainErrors', async () => {
    const boom = new Error('disk on fire')
    const container = testContainer()
    container.borrowBook = { execute: () => Promise.reject(boom) } as unknown as BorrowBook
    const store = storeWith(container)

    await expect(store.borrow('single')).rejects.toBe(boom)
    expect(store.error).toBeNull()
  })

  it('reports the allowance minus open loans, and never goes negative', async () => {
    const store = storeWith(testContainer({}, 2))
    await store.refresh()
    expect(store.remainingAllowance).toBe(2)

    await store.borrow('single')
    expect(store.openLoanCount).toBe(1)
    expect(store.remainingAllowance).toBe(1)

    await store.returnLoan('loan-1')
    expect(store.remainingAllowance).toBe(2)

  })

  it('clamps remainingAllowance at zero when open loans exceed the allowance', async () => {
    const container = testContainer({}, 2)
    const store = storeWith(container)
    await store.borrow('single')
    await store.borrow('double')
    // The allowance is lowered after the loans were taken out.
    container.currentMember = { ...container.currentMember, loanAllowance: 1 } as Member
    const lowered = storeWith(container)
    await lowered.refresh()

    expect(lowered.openLoanCount).toBe(2)
    expect(lowered.remainingAllowance).toBe(0)
  })
})
