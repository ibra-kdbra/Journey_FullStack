import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'

import client from '../config/default'

const { isProduction } = client

declare global {
	var prisma: PrismaClient | undefined
}

/**
 * Prisma 7 no longer reads the connection string from schema.prisma; the client
 * is handed a driver adapter, which is what opens the connection.
 */
const createClient = () =>
	new PrismaClient({
		adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
	})

export const prisma = global.prisma || createClient()

// Cache on globalThis outside production so dev hot reloads reuse one client/pool.
if (!isProduction) global.prisma = prisma
