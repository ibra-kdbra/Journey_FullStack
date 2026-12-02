import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  currentUser: vi.fn(),
  findUnique: vi.fn(),
}))

vi.mock('@clerk/nextjs/server', () => ({
  auth: mocks.auth,
  currentUser: mocks.currentUser,
}))
vi.mock('@/lib/db', () => ({ db: { user: { findUnique: mocks.findUnique } } }))

import {
  corsHeaders,
  forbidden,
  getAgencyAdmin,
  isAllowedOrigin,
  requireUserId,
  unauthorized,
} from '@/lib/api-auth'

const ENV_KEYS = [
  'CHECKOUT_ALLOWED_ORIGINS',
  'NEXT_PUBLIC_URL',
  'NEXT_PUBLIC_DOMAIN',
  'NEXT_PUBLIC_SCHEME',
] as const

describe('isAllowedOrigin / corsHeaders', () => {
  const saved: Record<string, string | undefined> = {}
  beforeEach(() => {
    for (const k of ENV_KEYS) {
      saved[k] = process.env[k]
      delete process.env[k]
    }
  })
  afterEach(() => {
    for (const k of ENV_KEYS) {
      if (saved[k] === undefined) delete process.env[k]
      else process.env[k] = saved[k]
    }
  })

  it('rejects missing and malformed origins', () => {
    expect(isAllowedOrigin(null)).toBe(false)
    expect(isAllowedOrigin('not a url')).toBe(false)
    expect(isAllowedOrigin('https://evil.example')).toBe(false)
  })

  it('allows the app origin from NEXT_PUBLIC_URL', () => {
    process.env.NEXT_PUBLIC_URL = 'https://app.example.com/some/path'
    expect(isAllowedOrigin('https://app.example.com')).toBe(true)
    expect(isAllowedOrigin('https://other.example.com')).toBe(false)
  })

  it('allows the platform domain and its subdomains, honouring the scheme', () => {
    process.env.NEXT_PUBLIC_DOMAIN = 'plura.test'
    process.env.NEXT_PUBLIC_SCHEME = 'https://'
    expect(isAllowedOrigin('https://plura.test')).toBe(true)
    expect(isAllowedOrigin('https://funnel.plura.test')).toBe(true)
    expect(isAllowedOrigin('http://funnel.plura.test')).toBe(false)
    expect(isAllowedOrigin('https://notplura.test')).toBe(false)
    expect(isAllowedOrigin('https://plura.test.evil.com')).toBe(false)
  })

  it('allows origins listed in CHECKOUT_ALLOWED_ORIGINS', () => {
    process.env.CHECKOUT_ALLOWED_ORIGINS =
      'https://a.example, https://b.example:8443 ,'
    expect(isAllowedOrigin('https://a.example')).toBe(true)
    expect(isAllowedOrigin('https://b.example:8443')).toBe(true)
    expect(isAllowedOrigin('https://c.example')).toBe(false)
  })

  it('only emits CORS headers for allowed origins', () => {
    process.env.CHECKOUT_ALLOWED_ORIGINS = 'https://a.example'
    expect(corsHeaders('https://evil.example')).toEqual({})
    expect(corsHeaders(null)).toEqual({})
    const h = corsHeaders('https://a.example')
    expect(h['Access-Control-Allow-Origin']).toBe('https://a.example')
    expect(h.Vary).toBe('Origin')
  })
})

describe('response helpers', () => {
  it('returns 401 and 403 JSON responses', async () => {
    expect(unauthorized().status).toBe(401)
    expect(forbidden().status).toBe(403)
    expect(await forbidden().json()).toEqual({ error: 'Forbidden' })
  })
})

describe('requireUserId', () => {
  it('returns the Clerk user id, or null when signed out', async () => {
    mocks.auth.mockResolvedValueOnce({ userId: 'user_1' })
    expect(await requireUserId()).toBe('user_1')
    mocks.auth.mockResolvedValueOnce({ userId: null })
    expect(await requireUserId()).toBeNull()
  })
})

describe('getAgencyAdmin', () => {
  beforeEach(() => {
    mocks.currentUser.mockReset()
    mocks.findUnique.mockReset()
  })
  const signedIn = () =>
    mocks.currentUser.mockResolvedValue({
      emailAddresses: [{ emailAddress: 'a@b.test' }],
    })

  it('returns null when signed out or without an email', async () => {
    mocks.currentUser.mockResolvedValue(null)
    expect(await getAgencyAdmin()).toBeNull()
    mocks.currentUser.mockResolvedValue({ emailAddresses: [] })
    expect(await getAgencyAdmin()).toBeNull()
    expect(mocks.findUnique).not.toHaveBeenCalled()
  })

  it('returns null for unknown users and users without an agency', async () => {
    signedIn()
    mocks.findUnique.mockResolvedValueOnce(null)
    expect(await getAgencyAdmin()).toBeNull()
    mocks.findUnique.mockResolvedValueOnce({ role: 'AGENCY_OWNER', agencyId: null })
    expect(await getAgencyAdmin()).toBeNull()
  })

  it('rejects non-admin roles', async () => {
    signedIn()
    for (const role of ['SUBACCOUNT_USER', 'SUBACCOUNT_GUEST']) {
      mocks.findUnique.mockResolvedValueOnce({ role, agencyId: 'ag_1' })
      expect(await getAgencyAdmin()).toBeNull()
    }
  })

  it('returns the user for agency owners and admins', async () => {
    signedIn()
    for (const role of ['AGENCY_OWNER', 'AGENCY_ADMIN']) {
      const user = { role, agencyId: 'ag_1' }
      mocks.findUnique.mockResolvedValueOnce(user)
      expect(await getAgencyAdmin()).toBe(user)
    }
    expect(mocks.findUnique).toHaveBeenCalledWith({ where: { email: 'a@b.test' } })
  })
})
