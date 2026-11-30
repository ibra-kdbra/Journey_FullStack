import Link from 'next/link'

export default function Home() {
	return (
		<main className="flex min-h-screen flex-col items-center justify-center gap-4 p-24">
			<h1 className="text-3xl font-semibold">Next-Prisma-Starter</h1>
			<p>Next.js, Prisma, Redux Toolkit (RTK Query) and Tailwind CSS.</p>
			<Link className="underline" href="/user">
				View users
			</Link>
		</main>
	)
}
