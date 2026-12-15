import { PrismaPg } from '@prisma/adapter-pg'
import { env } from '../config/env'
import { PrismaClient } from '../generated/prisma/client'

const processScope = globalThis as typeof globalThis & { prismaClient?: PrismaClient }

export function getPrisma(): PrismaClient {
  processScope.prismaClient ??= new PrismaClient({
    adapter: new PrismaPg({ connectionString: env.DATABASE_URL }),
  })
  return processScope.prismaClient
}
