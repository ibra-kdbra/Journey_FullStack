import { describe, expect, it } from 'vitest'
import endpoints from '../../src/advanced/DIP/good/endpoints'

describe('feedback endpoints', () => {
  it('v1 and v2 are distinct and not an external live domain', () => {
    expect(endpoints.FEEDBACK.v1.SUBMIT).not.toBe(endpoints.FEEDBACK.v2.SUBMIT)
    expect(endpoints.FEEDBACK.v1.SUBMIT).not.toContain('playside.io')
  })
})
