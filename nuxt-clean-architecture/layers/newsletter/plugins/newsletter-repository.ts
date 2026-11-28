import { createNewsletterRepository, selectRepositoryKind } from '../repositories/newsletter-repository-factory'

// The one place the repository is chosen and created. It runs once per Nuxt app,
// so every useNewsletter() call shares the same instance (a fresh in-memory
// repository per composable call could not see earlier subscribers).
export default defineNuxtPlugin(() => {
  const supabase = useRuntimeConfig().public.supabase as { url?: string, key?: string } | undefined
  const config = { supabaseUrl: supabase?.url, supabaseKey: supabase?.key }

  if (selectRepositoryKind(config) === 'in-memory') {
    console.warn(
      '[newsletter] SUPABASE_URL / SUPABASE_KEY are not set; using the in-memory repository. Subscriptions will not persist.',
    )
  }

  return {
    provide: { newsletterRepository: createNewsletterRepository(config) },
  }
})
