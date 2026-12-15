import type {
  AccessService,
  FolderAccessView,
  MemoryAccessView,
  UpdateFolderAccessInput,
  UpdateMemoryAccessInput,
} from './access.service'

export class AccessController {
  constructor(private readonly service: AccessService) {}

  getFolderAccess(userId: string, folderId: string): Promise<FolderAccessView> {
    return this.service.getFolderAccess(userId, folderId)
  }

  updateFolderAccess(
    userId: string,
    folderId: string,
    input: UpdateFolderAccessInput,
  ): Promise<FolderAccessView> {
    return this.service.updateFolderAccess(userId, folderId, input)
  }

  getMemoryAccess(userId: string, memoryId: string): Promise<MemoryAccessView> {
    return this.service.getMemoryAccess(userId, memoryId)
  }

  updateMemoryAccess(
    userId: string,
    memoryId: string,
    input: UpdateMemoryAccessInput,
  ): Promise<MemoryAccessView> {
    return this.service.updateMemoryAccess(userId, memoryId, input)
  }
}
