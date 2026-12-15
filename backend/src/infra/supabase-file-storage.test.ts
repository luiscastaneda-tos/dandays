import type { SupabaseClient } from '@supabase/supabase-js'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { logger } from '../shared/logger/logger'

vi.mock('../config/env', () => ({
  env: {
    SUPABASE_URL: 'https://supabase.test',
    SUPABASE_SECRET_KEY: 'test-secret',
  },
}))

import { SupabaseFileStorage } from './supabase-file-storage'

interface BucketMock {
  createSignedUploadUrl: ReturnType<typeof vi.fn>
  createSignedUrl: ReturnType<typeof vi.fn>
  createSignedUrls: ReturnType<typeof vi.fn>
  info: ReturnType<typeof vi.fn>
  remove: ReturnType<typeof vi.fn>
}

function createStorageHarness(): { storage: SupabaseFileStorage; bucket: BucketMock } {
  const bucket: BucketMock = {
    createSignedUploadUrl: vi.fn(),
    createSignedUrl: vi.fn(),
    createSignedUrls: vi.fn(),
    info: vi.fn(),
    remove: vi.fn(),
  }
  const client = {
    storage: {
      from: vi.fn(() => bucket),
    },
  } as unknown as SupabaseClient
  return { storage: new SupabaseFileStorage(client, 'avatars'), bucket }
}

describe('SupabaseFileStorage', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('returns the signed read URL on success and degrades 404 to null without warning', async () => {
    const warnSpy = vi.spyOn(logger, 'warn').mockImplementation(() => undefined)
    const { storage, bucket } = createStorageHarness()

    bucket.createSignedUrl.mockResolvedValueOnce({
      data: { signedUrl: 'https://cdn.test/a.webp?token=1' },
      error: null,
    })
    expect(await storage.createSignedReadUrl('users/u/a.webp', 3600)).toBe(
      'https://cdn.test/a.webp?token=1',
    )

    bucket.createSignedUrl.mockResolvedValueOnce({
      data: null,
      error: { statusCode: '404', message: 'Object not found' },
    })
    expect(await storage.createSignedReadUrl('users/u/missing.webp', 3600)).toBeNull()
    expect(warnSpy).not.toHaveBeenCalled()
  })

  it('degrades transient read errors and thrown exceptions to null and logs a warning', async () => {
    const warnSpy = vi.spyOn(logger, 'warn').mockImplementation(() => undefined)
    const { storage, bucket } = createStorageHarness()

    bucket.createSignedUrl.mockResolvedValueOnce({
      data: null,
      error: { statusCode: '503', message: 'Service unavailable' },
    })
    expect(await storage.createSignedReadUrl('users/u/a.webp', 3600)).toBeNull()

    bucket.createSignedUrl.mockRejectedValueOnce(new Error('network timeout'))
    expect(await storage.createSignedReadUrl('users/u/a.webp', 3600)).toBeNull()

    expect(warnSpy).toHaveBeenCalledTimes(2)
  })

  it('batch-signs unique paths, logs and skips individual errors, and avoids calling storage for empty lists', async () => {
    const warnSpy = vi.spyOn(logger, 'warn').mockImplementation(() => undefined)
    const { storage, bucket } = createStorageHarness()

    const empty = await storage.createSignedReadUrls([], 3600)
    expect(empty.size).toBe(0)
    expect(bucket.createSignedUrls).not.toHaveBeenCalled()

    bucket.createSignedUrls.mockResolvedValueOnce({
      data: [
        { path: 'users/u/a.webp', signedUrl: 'https://cdn.test/a', error: null },
        { path: 'users/u/missing.webp', signedUrl: '', error: 'not found' },
      ],
      error: null,
    })

    const map = await storage.createSignedReadUrls(
      ['users/u/a.webp', 'users/u/a.webp', 'users/u/missing.webp'],
      3600,
    )
    expect(bucket.createSignedUrls).toHaveBeenCalledWith(
      ['users/u/a.webp', 'users/u/missing.webp'],
      3600,
    )
    expect(map.get('users/u/a.webp')).toBe('https://cdn.test/a')
    expect(map.has('users/u/missing.webp')).toBe(false)
    expect(warnSpy).toHaveBeenCalledTimes(1)
  })

  it('degrades batch failures to an empty map with a warning', async () => {
    const warnSpy = vi.spyOn(logger, 'warn').mockImplementation(() => undefined)
    const { storage, bucket } = createStorageHarness()

    bucket.createSignedUrls.mockResolvedValueOnce({
      data: null,
      error: { message: 'boom' },
    })
    expect((await storage.createSignedReadUrls(['users/u/a.webp'], 3600)).size).toBe(0)

    bucket.createSignedUrls.mockRejectedValueOnce(new Error('timeout'))
    expect((await storage.createSignedReadUrls(['users/u/a.webp'], 3600)).size).toBe(0)

    expect(warnSpy).toHaveBeenCalledTimes(2)
  })

  it('performs best-effort deletion and swallows storage errors with a warning', async () => {
    const warnSpy = vi.spyOn(logger, 'warn').mockImplementation(() => undefined)
    const { storage, bucket } = createStorageHarness()

    bucket.remove.mockResolvedValueOnce({ data: [], error: null })
    await storage.delete('persons/a/old.webp')
    expect(bucket.remove).toHaveBeenCalledWith(['persons/a/old.webp'])
    expect(warnSpy).not.toHaveBeenCalled()

    bucket.remove.mockResolvedValueOnce({ data: null, error: { message: 'denied' } })
    await storage.delete('persons/a/old.webp')

    bucket.remove.mockRejectedValueOnce(new Error('network'))
    await storage.delete('persons/a/old.webp')

    expect(warnSpy).toHaveBeenCalledTimes(2)
  })

  it('reads object stat and returns null on 404 without warning', async () => {
    const warnSpy = vi.spyOn(logger, 'warn').mockImplementation(() => undefined)
    const { storage, bucket } = createStorageHarness()

    bucket.info.mockResolvedValueOnce({
      data: { size: 12345, contentType: 'image/jpeg' },
      error: null,
    })
    expect(await storage.stat('accounts/a/memories/m/1.jpg')).toEqual({
      sizeBytes: 12345,
      contentType: 'image/jpeg',
    })

    bucket.info.mockResolvedValueOnce({
      data: null,
      error: { statusCode: '404', message: 'Not found' },
    })
    expect(await storage.stat('accounts/a/memories/m/missing.jpg')).toBeNull()
    expect(warnSpy).not.toHaveBeenCalled()
  })
})
