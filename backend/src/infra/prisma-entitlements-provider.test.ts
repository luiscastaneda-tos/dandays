import { describe, expect, it, vi } from 'vitest'
import type { PrismaClient } from '../generated/prisma/client'
import { PrismaEntitlementsProvider } from './prisma-entitlements-provider'

describe('PrismaEntitlementsProvider', () => {
  it('sums storage bytes across all accounts sharing the same subscription (Family pool)', async () => {
    const findUnique = vi.fn().mockResolvedValue({ subscriptionId: 'sub-family-1' })
    const aggregate = vi.fn().mockResolvedValue({ _sum: { sizeBytes: 42_000n } })
    const prisma = {
      subscriptionAccount: { findUnique, count: vi.fn() },
      media: { aggregate },
    } as unknown as PrismaClient

    const provider = new PrismaEntitlementsProvider(prisma)
    const used = await provider.getUsage('account-member-2', 'storage_bytes')

    expect(used).toBe(42_000)
    expect(findUnique).toHaveBeenCalledWith({
      where: { accountId: 'account-member-2' },
      select: { subscriptionId: true },
    })
    expect(aggregate).toHaveBeenCalledWith({
      _sum: { sizeBytes: true },
      where: {
        status: { in: ['ready', 'pending'] },
        memory: {
          account: {
            subscriptionAccount: {
              subscriptionId: 'sub-family-1',
            },
          },
        },
      },
    })
  })

  it('falls back to single-account usage when no subscription covers the account', async () => {
    const findUnique = vi.fn().mockResolvedValue(null)
    const aggregate = vi.fn().mockResolvedValue({ _sum: { sizeBytes: 1_024n } })
    const prisma = {
      subscriptionAccount: { findUnique, count: vi.fn() },
      media: { aggregate },
    } as unknown as PrismaClient

    const provider = new PrismaEntitlementsProvider(prisma)
    const used = await provider.getUsage('account-orphan', 'storage_bytes')

    expect(used).toBe(1_024)
    expect(aggregate).toHaveBeenCalledWith({
      _sum: { sizeBytes: true },
      where: {
        status: { in: ['ready', 'pending'] },
        memory: { accountId: 'account-orphan' },
      },
    })
  })
})
