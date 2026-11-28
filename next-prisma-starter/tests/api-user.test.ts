import { beforeEach, describe, expect, it, vi } from 'vitest'

import { call } from './helpers'

vi.mock('@/utils/client', () => ({
	prisma: {
		user: { findMany: vi.fn(), count: vi.fn() },
	},
}))

import { prisma } from '@/utils/client'
import handler from '@/pages/api/user/index'

const model = prisma.user as unknown as {
	findMany: ReturnType<typeof vi.fn>
	count: ReturnType<typeof vi.fn>
}

describe('/api/user', () => {
	beforeEach(() => {
		model.findMany.mockReset().mockResolvedValue([{ id: 1 }])
		model.count.mockReset().mockResolvedValue(1)
	})

	it('returns a paginated list on GET with default take/skip', async () => {
		const res = await call(handler, { method: 'GET' })
		expect(res.statusCode).toBe(200)
		expect(res.body).toMatchObject({
			success: true,
			data: [{ id: 1 }],
			pagination: { take: 20, skip: 0, total: 1 },
		})
		expect(model.findMany).toHaveBeenCalledWith(
			expect.objectContaining({ take: 20, skip: 0 })
		)
	})

	it('passes take/skip through from the query', async () => {
		await call(handler, { query: { take: '5', skip: '10' } })
		expect(model.findMany).toHaveBeenCalledWith(
			expect.objectContaining({ take: 5, skip: 10 })
		)
	})

	it('rejects an invalid or oversized take with 400 and never queries', async () => {
		for (const take of ['0', '101', 'abc', '-1']) {
			const res = await call(handler, { query: { take } })
			expect(res.statusCode).toBe(400)
		}
		expect(model.findMany).not.toHaveBeenCalled()
	})

	it('answers non-GET methods with 405', async () => {
		const res = await call(handler, { method: 'POST' })
		expect(res.statusCode).toBe(405)
	})

	it('returns 500 without leaking the error when the database fails', async () => {
		model.findMany.mockRejectedValue(new Error('connection string secret'))
		const res = await call(handler, { method: 'GET' })
		expect(res.statusCode).toBe(500)
		expect(JSON.stringify(res.body)).not.toContain('secret')
	})
})
