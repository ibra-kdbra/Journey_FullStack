import { describe, expect, it } from 'vitest'

import { parsePagination } from '@/utils/pagination'

describe('parsePagination', () => {
	it('defaults to take 20, skip 0', () => {
		expect(parsePagination({})).toEqual({ ok: true, value: { take: 20, skip: 0 } })
	})
	it('rejects arrays, negatives and out-of-range values', () => {
		expect(parsePagination({ take: ['1', '2'] }).ok).toBe(false)
		expect(parsePagination({ skip: '-1' }).ok).toBe(false)
		expect(parsePagination({ take: '101' }).ok).toBe(false)
	})
})
