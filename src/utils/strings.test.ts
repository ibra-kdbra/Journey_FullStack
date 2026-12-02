import { describe, expect, test } from 'bun:test'
import { isPmString, isTrueString } from '@/utils/strings'

describe('isTrueString', () => {
  test.each(['true', 'TRUE', '1', 'on', 'Yes'])('treats %p as true', (v) => {
    expect(isTrueString(v)).toBe(true)
  })
  test.each(['false', '0', 'off', 'no', '', 'truee', ' true'])(
    'treats %p as false',
    (v) => {
      expect(isTrueString(v)).toBe(false)
    }
  )
  test('treats undefined as false', () => {
    expect(isTrueString(undefined)).toBe(false)
  })
})

describe('isPmString', () => {
  test.each(['pm', 'PM', 'p', 'P'])('treats %p as PM', (v) => {
    expect(isPmString(v)).toBe(true)
  })
  test.each(['am', 'a', '', 'pmx'])('treats %p as not PM', (v) => {
    expect(isPmString(v)).toBe(false)
  })
  test('treats undefined as not PM', () => {
    expect(isPmString(undefined)).toBe(false)
  })
})
