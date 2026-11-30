import React, { useEffect } from 'react'

import { useGetUsersQuery } from '@/redux/api/userApi'

const User = () => {
	const { isLoading, isFetching, error, data } = useGetUsersQuery()

	useEffect(() => {
		if (!isLoading && error) {
			console.error(`>>> ERROR:`, error)
		}
	}, [isLoading, error])

	if (isLoading || isFetching) return <span>Loading...</span>
	if (error) return <p>Could not load users.</p>
	if (!data?.length) return <p>No users yet. Run `npm run seed`.</p>

	return (
		<main className="p-8">
			<h1 className="mb-4 text-2xl font-semibold">Users</h1>
			<ul className="space-y-1">
				{data.map((user) => (
					<li key={user.id}>{user.name}</li>
				))}
			</ul>
		</main>
	)
}

export default User
