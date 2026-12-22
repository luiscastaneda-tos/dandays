import { randomBytes } from 'node:crypto'
import type { AccessResolver } from '../../shared/access/access-resolver'
import { AppError } from '../../shared/errors/app-error'
import type { FileStorage } from '../../shared/storage/file-storage'
import { PUBLIC_MEDIA_READ_URL_TTL_SECONDS } from '../../shared/storage/media-rules'
import type { PublicLinksRepository } from './public-links.repository'
import {
  PUBLIC_LINK_TOKEN_REGEX,
  type PublicLinkAccessMode,
  type PublicLinkResponse,
  type PublicLinkSummary,
  type PublicMemoryResponse,
  type StoredPublicLink,
} from './public-links.types'

function defaultGenerateToken(): string {
  return randomBytes(16).toString('base64url')
}

export class PublicLinksService {
  private readonly normalizedAppUrl: string

  constructor(
    private readonly repository: PublicLinksRepository,
    private readonly accessResolver: AccessResolver,
    private readonly memoriesStorage: FileStorage,
    appUrl: string,
    private readonly generateToken: () => string = defaultGenerateToken,
    private readonly mediaUrlTtlSeconds: number = PUBLIC_MEDIA_READ_URL_TTL_SECONDS,
  ) {
    this.normalizedAppUrl = appUrl.replace(/\/+$/, '')
  }

  private async assertCanShare(userId: string, memoryId: string): Promise<void> {
    const access = await this.accessResolver.resolveMemory(userId, memoryId)
    if (access === null) {
      throw new AppError('NOT_FOUND', { resource: 'memory' })
    }
    if (access.role !== 'owner') {
      throw new AppError('FORBIDDEN')
    }
  }

  private toSummary(stored: StoredPublicLink): PublicLinkSummary {
    return {
      id: stored.id,
      token: stored.token,
      url: `${this.normalizedAppUrl}/r/${stored.token}`,
      accessMode: stored.accessMode,
      createdAt: stored.createdAt,
    }
  }

  async getForMemory(userId: string, memoryId: string): Promise<PublicLinkResponse> {
    await this.assertCanShare(userId, memoryId)
    const active = await this.repository.findActiveByMemoryId(memoryId)
    return { link: active === null ? null : this.toSummary(active) }
  }

  async upsertForMemory(
    userId: string,
    memoryId: string,
    accessMode: PublicLinkAccessMode,
  ): Promise<PublicLinkResponse> {
    await this.assertCanShare(userId, memoryId)
    if (accessMode === 'contribute') {
      throw new AppError('PUBLIC_LINK_MODE_UNAVAILABLE')
    }
    const stored = await this.repository.upsertActive({
      memoryId,
      createdByUserId: userId,
      accessMode,
      token: this.generateToken(),
    })
    return { link: this.toSummary(stored) }
  }

  async rotateForMemory(userId: string, memoryId: string): Promise<PublicLinkResponse> {
    await this.assertCanShare(userId, memoryId)
    const stored = await this.repository.rotateActive({
      memoryId,
      createdByUserId: userId,
      token: this.generateToken(),
    })
    return { link: this.toSummary(stored) }
  }

  async revokeForMemory(userId: string, memoryId: string): Promise<void> {
    await this.assertCanShare(userId, memoryId)
    await this.repository.revokeActive(memoryId)
  }

  async getPublicMemory(params: {
    readonly token: string
    readonly limit: number
    readonly cursor?: string | undefined
  }): Promise<PublicMemoryResponse> {
    if (!PUBLIC_LINK_TOKEN_REGEX.test(params.token)) {
      throw new AppError('NOT_FOUND', { resource: 'memory' })
    }

    const page = await this.repository.findPublicMemoryByToken(params)
    if (page === null) {
      throw new AppError('NOT_FOUND', { resource: 'memory' })
    }

    const keys = page.media.items.map((item) => item.storageKey)
    const signedUrls = await this.memoriesStorage.createSignedReadUrls(
      keys,
      this.mediaUrlTtlSeconds,
    )
    const expiresAt = new Date(Date.now() + this.mediaUrlTtlSeconds * 1000).toISOString()

    const items = page.media.items.flatMap((item) => {
      const url = signedUrls.get(item.storageKey)
      if (url === undefined) {
        return []
      }
      return [{ id: item.id, kind: item.kind, url, expiresAt }]
    })

    return {
      memory: {
        title: page.memory.title,
        happenedAt: page.memory.happenedAt,
        place: page.memory.place,
        emotions: page.memory.emotions,
        description: page.memory.description,
        sharedBy: {
          displayName: page.memory.sharedByDisplayName,
        },
      },
      media: {
        items,
        total: page.media.total,
        nextCursor: page.media.nextCursor,
      },
    }
  }
}
