'use server'

import { getPublicMemory } from '@/features/public-memory/queries'
import type { PublicMemoryLoadResult } from '@/features/public-memory/types'

export async function loadPublicMemoryPageAction(
  token: string,
  cursor?: string,
): Promise<PublicMemoryLoadResult> {
  return getPublicMemory(token, cursor)
}
