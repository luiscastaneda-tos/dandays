import 'server-only'
import { attempt } from '@/lib/attempt'
import { apiOrigin } from '@/lib/env'
import type { PublicMemoryLoadResult, PublicMemoryResponse } from '@/features/public-memory/types'

const DEFAULT_PUBLIC_MEDIA_LIMIT = 24
const DEFAULT_RETRY_AFTER_SECONDS = 15

function parseRetryAfterSeconds(headerValue: string | null): number {
  if (headerValue === null) {
    return DEFAULT_RETRY_AFTER_SECONDS
  }
  const trimmed = headerValue.trim()
  if (trimmed === '') {
    return DEFAULT_RETRY_AFTER_SECONDS
  }
  const numeric = Number(trimmed)
  if (Number.isFinite(numeric) && numeric > 0) {
    return Math.ceil(numeric)
  }
  const targetMs = Date.parse(trimmed)
  if (!Number.isNaN(targetMs)) {
    const diffSeconds = Math.ceil((targetMs - Date.now()) / 1000)
    if (diffSeconds > 0) {
      return diffSeconds
    }
  }
  return DEFAULT_RETRY_AFTER_SECONDS
}

function isPublicMemoryResponse(value: unknown): value is PublicMemoryResponse {
  if (typeof value !== 'object' || value === null) {
    return false
  }
  if (!('memory' in value) || !('media' in value)) {
    return false
  }
  const record = value as { memory: unknown; media: unknown }
  if (typeof record.memory !== 'object' || record.memory === null) {
    return false
  }
  if (typeof record.media !== 'object' || record.media === null) {
    return false
  }
  return 'items' in record.media && Array.isArray(record.media.items)
}

export async function getPublicMemory(
  token: string,
  cursor?: string,
  limit: number = DEFAULT_PUBLIC_MEDIA_LIMIT,
): Promise<PublicMemoryLoadResult> {
  if (token.trim() === '') {
    return { status: 'not_found' }
  }

  const url = new URL(`/api/v1/public/memories/${encodeURIComponent(token)}`, apiOrigin())
  if (cursor !== undefined && cursor !== '') {
    url.searchParams.set('cursor', cursor)
  }
  url.searchParams.set('limit', String(limit))

  const response = await attempt(() =>
    fetch(url.toString(), {
      method: 'GET',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    }),
  )

  if (response === null) {
    return { status: 'error' }
  }
  if (response.status === 404) {
    return { status: 'not_found' }
  }
  if (response.status === 429) {
    return {
      status: 'rate_limited',
      retryAfterSeconds: parseRetryAfterSeconds(response.headers.get('retry-after')),
    }
  }
  if (!response.ok) {
    return { status: 'error' }
  }

  const body = await attempt(() => response.json() as Promise<unknown>)
  if (!isPublicMemoryResponse(body)) {
    return { status: 'error' }
  }

  return { status: 'ok', data: body }
}
