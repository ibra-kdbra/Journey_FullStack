import { describe, expect, it } from 'vitest'
import { selectRepositoryKind } from '../../repositories/newsletter-repository-factory'

const creds = { supabaseUrl: 'https://x.supabase.co', supabaseKey: 'anon' }

describe('selectRepositoryKind', () => {
  it('uses Supabase whenever credentials are configured', () => {
    expect(selectRepositoryKind(creds)).toBe('supabase')
  })

  it('falls back to in-memory without credentials', () => {
    expect(selectRepositoryKind({})).toBe('in-memory')
    expect(selectRepositoryKind({ supabaseUrl: 'https://x.supabase.co' })).toBe('in-memory')
    expect(selectRepositoryKind({ supabaseKey: 'anon' })).toBe('in-memory')
  })

  it('does not read NODE_ENV or the test runner', () => {
    // Same answer in this vitest process whatever NODE_ENV says.
    const before = process.env.NODE_ENV
    process.env.NODE_ENV = 'development'
    expect(selectRepositoryKind(creds)).toBe('supabase')
    process.env.NODE_ENV = before
  })
})
