import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { getAgencyPercent } from '@/lib/platform-fees'

const NEW = 'NEXT_PUBLIC_PLATFORM_AGENCY_PERCENT'
const OLD = 'NEXT_PUBLIC_PLATFORM_AGENY_PERCENT'

describe('getAgencyPercent', () => {
  const saved = { n: process.env[NEW], o: process.env[OLD] }
  beforeEach(() => {
    delete process.env[NEW]
    delete process.env[OLD]
  })
  afterEach(() => {
    if (saved.n === undefined) delete process.env[NEW]
    else process.env[NEW] = saved.n
    if (saved.o === undefined) delete process.env[OLD]
    else process.env[OLD] = saved.o
  })

  it('reads the new name', () => {
    process.env[NEW] = '3'
    expect(getAgencyPercent()).toBe('3')
  })
  it('falls back to the old misspelled name', () => {
    process.env[OLD] = '5'
    expect(getAgencyPercent()).toBe('5')
  })
  it('prefers the new name when both are set', () => {
    process.env[NEW] = '3'
    process.env[OLD] = '5'
    expect(getAgencyPercent()).toBe('3')
  })
  it('returns undefined when neither is set (or empty)', () => {
    expect(getAgencyPercent()).toBeUndefined()
    process.env[NEW] = ''
    expect(getAgencyPercent()).toBeUndefined()
  })
})
