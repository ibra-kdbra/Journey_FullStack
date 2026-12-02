import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  findFirst: vi.fn(),
  upsert: vi.fn(),
}))

vi.mock('@/lib/db', () => ({
  db: {
    agency: { findFirst: mocks.findFirst },
    subscription: { upsert: mocks.upsert },
  },
}))
vi.mock('../lib/db', () => ({
  db: {
    agency: { findFirst: mocks.findFirst },
    subscription: { upsert: mocks.upsert },
  },
}))
vi.mock('@/lib/stripe', () => ({ stripe: {} }))
vi.mock('../lib/stripe', () => ({ stripe: {} }))

import { subscriptionCreated } from '@/lib/stripe/stripe-actions'

const subscription = (status: string) =>
  ({
    id: 'sub_1',
    status,
    current_period_end: 1_700_000_000,
    plan: { id: 'price_1' },
  }) as any

describe('subscriptionCreated', () => {
  beforeEach(() => {
    mocks.findFirst.mockReset()
    mocks.upsert.mockReset()
    vi.spyOn(console, 'log').mockImplementation(() => {})
  })

  it('upserts an active subscription for the agency owning the customer', async () => {
    mocks.findFirst.mockResolvedValue({ id: 'ag_1', SubAccount: [] })
    await subscriptionCreated(subscription('active'), 'cus_1')

    expect(mocks.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { customerId: 'cus_1' } })
    )
    const arg = mocks.upsert.mock.calls[0][0]
    expect(arg.where).toEqual({ agencyId: 'ag_1' })
    expect(arg.create).toEqual(arg.update)
    expect(arg.create).toMatchObject({
      active: true,
      agencyId: 'ag_1',
      customerId: 'cus_1',
      priceId: 'price_1',
      plan: 'price_1',
      subscritiptionId: 'sub_1',
    })
    expect(arg.create.currentPeriodEndDate).toEqual(new Date(1_700_000_000_000))
  })

  it('marks non-active subscriptions as inactive', async () => {
    mocks.findFirst.mockResolvedValue({ id: 'ag_1', SubAccount: [] })
    await subscriptionCreated(subscription('past_due'), 'cus_1')
    expect(mocks.upsert.mock.calls[0][0].create.active).toBe(false)
  })

  it('does not write when no agency matches the customer', async () => {
    mocks.findFirst.mockResolvedValue(null)
    await subscriptionCreated(subscription('active'), 'cus_missing')
    expect(mocks.upsert).not.toHaveBeenCalled()
  })
})
