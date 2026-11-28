import type { NextApiRequest, NextApiResponse } from 'next'

/** Minimal req/res pair for exercising a Next API handler without a server. */
export const mockRes = () => {
	const res = {
		statusCode: 0,
		body: undefined as unknown,
		status(code: number) {
			res.statusCode = code
			return res
		},
		json(payload: unknown) {
			res.body = payload
			return res
		},
	}
	return res
}

export const call = async (
	handler: (req: NextApiRequest, res: NextApiResponse) => unknown,
	req: Partial<NextApiRequest>
) => {
	const res = mockRes()
	await handler(
		{ method: 'GET', query: {}, ...req } as NextApiRequest,
		res as unknown as NextApiResponse
	)
	return res
}
