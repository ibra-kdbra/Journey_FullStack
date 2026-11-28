// @vitest-environment nuxt
import { describe, it, expect, beforeEach, vi } from 'vitest'
import type { VueWrapper } from '@vue/test-utils'
import { flushPromises } from '@vue/test-utils'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import NewsletterForm from '../../components/NewsletterForm.vue'
import { EMAIL_ERRORS } from '~/shared/email'

describe('NewsletterForm', () => {
  let wrapper: VueWrapper

  beforeEach(async () => {
    // mountSuspended gives the component the real Nuxt app: router, and the
    // newsletter plugin's repository (in-memory here, as no Supabase
    // credentials are configured in tests).
    wrapper = await mountSuspended(NewsletterForm)
  })

  // Helpers
  const findForm = () => wrapper.find('[data-testid="newsletter-form"]')
  const findEmailInput = () => wrapper.find('[data-testid="newsletter-email"]')
  const findSubmitButton = () => wrapper.find('[data-testid="newsletter-submit"]')
  const findMessage = () => wrapper.find('[data-testid="newsletter-message"]')

  it('should render the form correctly', () => {
    expect(findForm().exists()).toBe(true)
    expect(findEmailInput().exists()).toBe(true)
    expect(findSubmitButton().exists()).toBe(true)
    expect(findMessage().exists()).toBe(true)
  })

  it('should disable the button when email field is empty and enables when filled', async () => {
    await findEmailInput().setValue('')
    expect(findSubmitButton().attributes('disabled')).toBeDefined() // disabled = true

    await findEmailInput().setValue('not empty')
    expect(findSubmitButton().attributes('disabled')).toBeUndefined() // disabled = false
  })

  it('should have required attribute on email input', () => {
    expect(findEmailInput().attributes('required')).toBeDefined()
  })

  describe('on form submit', () => {
    it('should render an error message on invalid email', async () => {
      await findEmailInput().setValue('invalid-email')
      expect(findMessage().text()).toBe('')

      await findForm().trigger('submit')
      await flushPromises()

      expect(findMessage().text()).toBe(EMAIL_ERRORS.INVALID)
      // The invalid address is kept so the visitor can correct it.
      expect((findEmailInput().element as HTMLInputElement).value).toBe('invalid-email')
    })

    it('should navigate to the success page and reset the form on valid email', async () => {
      const router = useRouter()
      await findEmailInput().setValue('valid@example.com')

      await findForm().trigger('submit')
      await flushPromises()

      await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/newsletter/success'))
      expect(findMessage().text()).toBe('')
      expect((findEmailInput().element as HTMLInputElement).value).toBe('')
    })

    it('should render an error when the email is already subscribed', async () => {
      // The repository is shared across the app, so the second submit of the
      // same address is rejected (this is what a per-call repository missed).
      await findEmailInput().setValue('twice@example.com')
      await findForm().trigger('submit')
      await flushPromises()

      await findEmailInput().setValue('twice@example.com')
      await findForm().trigger('submit')
      await flushPromises()

      expect(findMessage().text()).not.toBe('')
    })
  })
})
