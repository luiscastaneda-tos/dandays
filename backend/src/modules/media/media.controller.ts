import type {
  ListMediaResult,
  MediaGalleryItem,
  MediaService,
  SignedMediaUploadItem,
  UploadFileDescriptor,
} from './media.service'

export class MediaController {
  constructor(private readonly service: MediaService) {}

  listForMemory = (
    callerUserId: string,
    accountId: string,
    memoryId: string,
    query: { readonly cursor?: string | undefined; readonly limit: number },
  ): Promise<ListMediaResult> =>
    this.service.listForMemory(callerUserId, memoryId, query, accountId)

  createUploadBatch = (
    callerUserId: string,
    memoryId: string,
    files: readonly UploadFileDescriptor[],
  ): Promise<{ readonly items: readonly SignedMediaUploadItem[] }> =>
    this.service.createUploadBatch(callerUserId, memoryId, files)

  completeUpload = (
    callerUserId: string,
    accountId: string,
    mediaId: string,
  ): Promise<MediaGalleryItem> => this.service.completeUpload(callerUserId, mediaId, accountId)

  remove = (callerUserId: string, mediaId: string): Promise<void> =>
    this.service.remove(callerUserId, mediaId)
}
