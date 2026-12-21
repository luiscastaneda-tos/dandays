import type { PublicLinksService } from './public-links.service'
import type {
  PublicLinkAccessMode,
  PublicLinkResponse,
  PublicMemoryResponse,
} from './public-links.types'

export class PublicLinksController {
  constructor(private readonly service: PublicLinksService) {}

  async getForMemory(userId: string, memoryId: string): Promise<PublicLinkResponse> {
    return await this.service.getForMemory(userId, memoryId)
  }

  async upsertForMemory(
    userId: string,
    memoryId: string,
    accessMode: PublicLinkAccessMode,
  ): Promise<PublicLinkResponse> {
    return await this.service.upsertForMemory(userId, memoryId, accessMode)
  }

  async rotateForMemory(userId: string, memoryId: string): Promise<PublicLinkResponse> {
    return await this.service.rotateForMemory(userId, memoryId)
  }

  async revokeForMemory(userId: string, memoryId: string): Promise<void> {
    await this.service.revokeForMemory(userId, memoryId)
  }

  async getPublicMemory(params: {
    readonly token: string
    readonly limit: number
    readonly cursor?: string | undefined
  }): Promise<PublicMemoryResponse> {
    return await this.service.getPublicMemory(params)
  }
}
