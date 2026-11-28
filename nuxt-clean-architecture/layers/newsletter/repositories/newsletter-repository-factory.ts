import type { INewsletterRepository } from '../domain/ports/newsletter-repository-interface'
import { createInMemoryRepository } from './in-memory-newsletter-repository'
import { createSupabaseNewsletterRepository } from './supabase-newsletter-repository'

export type RepositoryKind = 'in-memory' | 'supabase'

export interface RepositoryConfig {
  /** public.supabase.url / public.supabase.key from @nuxtjs/supabase's runtime config. */
  supabaseUrl?: string
  supabaseKey?: string
}

// Pure and environment-blind: it looks at configuration only, never at NODE_ENV
// or the test runner. @nuxtjs/supabase is registered only when SUPABASE_URL and
// SUPABASE_KEY are set (see nuxt.config.ts), so "credentials present" is the one
// signal that the Supabase repository can work. That means `nuxt dev` with those
// variables set exercises Supabase, and tests get the in-memory repository
// simply because they have no credentials (or inject their own double).
export const selectRepositoryKind = (config: RepositoryConfig): RepositoryKind =>
  config.supabaseUrl && config.supabaseKey ? 'supabase' : 'in-memory'

export const createNewsletterRepository = (config: RepositoryConfig): INewsletterRepository =>
  selectRepositoryKind(config) === 'supabase'
    ? createSupabaseNewsletterRepository()
    : createInMemoryRepository()
