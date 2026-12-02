import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  header: vi.fn(),
  constructEvent: vi.fn(),
  subscriptionCreated: vi.fn(),
}))

vi.mock('next/headers', () => ({ headers: () => ({ get: mocks.header }) }))
vi.mock('@/lib/stripe', () => ({
  stripe: { webhooks: { constructEvent: mocks.constructEvent } },
}))
vi.mock('@/lib/stripe/stripe-actions', () => ({
  subscriptionCreated: mocks.subscriptionCreated,
}))

import { POST } from '@/app/api/stripe/webhook/route'

const call = () =>
  POST(new Request('http://localhost/api/stripe/webhook', { method: 'POST', body: '{}' }) as any)

const event = (type: string, status = 'active', metadata = {}) => ({
  type,
  data: { object: { status, customer: 'cus_1', metadata } },
})

describe('POST /api/stripe/webhook', () => {
  const saved = { ...process.env }
  beforeEach(() => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    mocks.header.mockReset().mockReturnValue('t=1,v1=sig')
    mocks.constructEvent.mockReset()
    mocks.subscriptionCreated.mockReset()
    process.env.STRIPE_SECRET_KEY = 'sk_test_x'
    process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test'
    process.env.STRIPE_WEBHOOK_SECRET_LIVE = 'whsec_live'
  })
  afterEach(() => {
    process.env = { ...saved }
  })

  it('returns 400 without verifying when the signature is missing', async () => {
    mocks.header.mockReturnValue(null)
    expect((await call()).status).toBe(400)
    expect(mocks.constructEvent).not.toHaveBeenCalled()
  })

  it('returns 400 when no webhook secret is configured', async () => {
    delete process.env.STRIPE_WEBHOOK_SECRET
    expect((await call()).status).toBe(400)
    expect(mocks.constructEvent).not.toHaveBeenCalled()
  })

  it('returns 400 when signature verification fails', async () => {
    mocks.constructEvent.mockImplementation(() => {
      throw new Error('bad signature')
    })
    expect((await call()).status).toBe(400)
  })

  it('uses the test secret with a test key and the live secret with a live key', async () => {
    mocks.constructEvent.mockReturnValue(event('product.created'))
    await call()
    expect(mocks.constructEvent.mock.calls[0][2]).toBe('whsec_test')
    process.env.STRIPE_SECRET_KEY = 'sk_live_x'
    await call()
    expect(mocks.constructEvent.mock.calls[1][2]).toBe('whsec_live')
  })

  it('stores active subscription events', async () => {
    mocks.constructEvent.mockReturnValue(event('customer.subscription.created'))
    expect((await call()).status).toBe(200)
    expect(mocks.subscriptionCreated).toHaveBeenCalledTimes(1)
    expect(mocks.subscriptionCreated.mock.calls[0][1]).toBe('cus_1')
  })

  it('skips inactive subscriptions and connected-account subscriptions', async () => {
    mocks.constructEvent.mockReturnValueOnce(
      event('customer.subscription.updated', 'canceled')
    )
    expect((await call()).status).toBe(200)
    mocks.constructEvent.mockReturnValueOnce(
      event('customer.subscription.created', 'active', { connectAccountPayments: 'x' })
    )
    expect((await call()).status).toBe(200)
    expect(mocks.subscriptionCreated).not.toHaveBeenCalled()
  })

  it('does not fall through to subscription handling for other events', async () => {
    mocks.constructEvent.mockReturnValue(event('price.updated'))
    expect((await call()).status).toBe(200)
    expect(mocks.subscriptionCreated).not.toHaveBeenCalled()
  })
})
