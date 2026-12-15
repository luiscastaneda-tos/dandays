import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { env } from '../config/env'
import { logger, serializeError } from '../shared/logger/logger'
import type { FileStorage, SignedUpload, StoredObjectStat } from '../shared/storage/file-storage'

const processScope = globalThis as typeof globalThis & { supabaseClient?: SupabaseClient }

const NOT_FOUND_STATUS = 404

export function getSupabaseClient(): SupabaseClient {
  processScope.supabaseClient ??= createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
  return processScope.supabaseClient
}

interface StorageFailure {
  readonly status?: number | undefined
  readonly statusCode?: string | undefined
}

function isNotFound(error: StorageFailure): boolean {
  return error.status === NOT_FOUND_STATUS || error.statusCode === String(NOT_FOUND_STATUS)
}

export class SupabaseFileStorage implements FileStorage {
  constructor(
    private readonly client: SupabaseClient,
    private readonly bucket: string,
  ) {}

  async createSignedUploadUrl(path: string): Promise<SignedUpload> {
    const result = await this.client.storage.from(this.bucket).createSignedUploadUrl(path)
    if (result.error !== null) {
      throw new Error(`Could not create a signed upload URL in bucket ${this.bucket}.`, {
        cause: result.error,
      })
    }
    return { path: result.data.path, uploadUrl: result.data.signedUrl, token: result.data.token }
  }

  async createSignedReadUrl(path: string, expiresInSeconds: number): Promise<string | null> {
    try {
      const result = await this.client.storage
        .from(this.bucket)
        .createSignedUrl(path, expiresInSeconds)
      if (result.error === null) {
        return result.data.signedUrl
      }
      if (!isNotFound(result.error)) {
        logger.warn('Could not create a signed read URL; degrading to null.', {
          bucket: this.bucket,
          path,
          error: serializeError(result.error),
        })
      }
      return null
    } catch (error: unknown) {
      logger.warn('Unexpected error creating a signed read URL; degrading to null.', {
        bucket: this.bucket,
        path,
        error: serializeError(error),
      })
      return null
    }
  }

  async createSignedReadUrls(
    paths: readonly string[],
    expiresInSeconds: number,
  ): Promise<ReadonlyMap<string, string>> {
    const uniquePaths = [...new Set(paths)]
    const signedByPath = new Map<string, string>()
    if (uniquePaths.length === 0) {
      return signedByPath
    }
    try {
      const result = await this.client.storage
        .from(this.bucket)
        .createSignedUrls(uniquePaths, expiresInSeconds)
      if (result.error !== null) {
        logger.warn('Could not create batch signed read URLs; degrading to empty map.', {
          bucket: this.bucket,
          count: uniquePaths.length,
          error: serializeError(result.error),
        })
        return signedByPath
      }
      for (const entry of result.data) {
        if (entry.error !== null) {
          logger.warn('Could not sign one path in batch; skipping it.', {
            bucket: this.bucket,
            path: entry.path,
            error: entry.error,
          })
          continue
        }
        if (entry.path !== null && entry.signedUrl !== null && entry.signedUrl !== '') {
          signedByPath.set(entry.path, entry.signedUrl)
        }
      }
      return signedByPath
    } catch (error: unknown) {
      logger.warn('Unexpected error creating batch signed read URLs; degrading to empty map.', {
        bucket: this.bucket,
        count: uniquePaths.length,
        error: serializeError(error),
      })
      return signedByPath
    }
  }

  async stat(path: string): Promise<StoredObjectStat | null> {
    try {
      const result = await this.client.storage.from(this.bucket).info(path)
      if (result.error !== null) {
        if (!isNotFound(result.error)) {
          logger.warn('Could not read file info from storage.', {
            bucket: this.bucket,
            path,
            error: serializeError(result.error),
          })
        }
        return null
      }
      const sizeBytes = typeof result.data.size === 'number' ? result.data.size : 0
      const contentType =
        typeof result.data.contentType === 'string' ? result.data.contentType : null
      return { sizeBytes, contentType }
    } catch (error: unknown) {
      logger.warn('Unexpected error reading file info from storage.', {
        bucket: this.bucket,
        path,
        error: serializeError(error),
      })
      return null
    }
  }

  async delete(path: string): Promise<void> {
    try {
      const result = await this.client.storage.from(this.bucket).remove([path])
      if (result.error !== null) {
        logger.warn('Could not delete file from storage.', {
          bucket: this.bucket,
          path,
          error: serializeError(result.error),
        })
      }
    } catch (error: unknown) {
      logger.warn('Unexpected error deleting file from storage.', {
        bucket: this.bucket,
        path,
        error: serializeError(error),
      })
    }
  }
}
