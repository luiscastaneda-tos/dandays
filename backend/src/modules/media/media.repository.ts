import type { MediaKindValue } from '../../shared/storage/media-rules'
import type { StoredMediaGalleryItem } from './media.service'

export interface ListReadyMediaParams {
  readonly memoryId: string
  readonly viewerUserId: string
  readonly cursor?: string | undefined
  readonly limit: number
}

export interface StoredListMediaResult {
  readonly items: readonly StoredMediaGalleryItem[]
  readonly nextCursor: string | null
}

export interface CreatePendingBatchParams {
  readonly memoryId: string
  readonly uploadedByUserId: string
  readonly files: readonly {
    readonly id: string
    readonly kind: MediaKindValue
    readonly storageKey: string
    readonly sizeBytes: number
  }[]
}

export interface MarkMediaReadyResult {
  readonly item: StoredMediaGalleryItem
  readonly transitioned: boolean
}

export interface MediaRepository {
  listReadyByMemory(params: ListReadyMediaParams): Promise<StoredListMediaResult>
  findById(mediaId: string, viewerUserId: string): Promise<StoredMediaGalleryItem | null>
  createPendingBatch(params: CreatePendingBatchParams): Promise<void>
  markReady(
    mediaId: string,
    sizeBytes: number,
    viewerUserId: string,
  ): Promise<MarkMediaReadyResult | null>
  deleteById(mediaId: string): Promise<string | null>
  deleteManyByIds(mediaIds: readonly string[]): Promise<void>
  listAccountMemberIds(accountId: string): Promise<readonly string[]>
}
