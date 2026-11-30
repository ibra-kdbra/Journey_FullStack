import {
	createApi,
	BaseQueryFn,
	fetchBaseQuery,
	FetchBaseQueryError,
} from '@reduxjs/toolkit/query/react'

/** Public shape returned by GET /api/user (no email or role). */
export type PublicUser = {
	id: string
	name: string
	avatar: string | null
	createdAt: string
}

const baseQuery = fetchBaseQuery({
	// No Authorization header: the API routes do not check one (see README, "API access").
	baseUrl: '/api',
})

const userApi = createApi({
	baseQuery,
	endpoints: (build) => ({
		getUsers: build.query<PublicUser[], void>({
			query: () => '/user',
			transformResponse: (res: { data: PublicUser[] }) => res.data,
		}),
	}),
})

export const { useGetUsersQuery, useLazyGetUsersQuery } = userApi

export default userApi
