import type {
  PublicLinkAccessMode,
  StoredPublicLink,
  StoredPublicMemoryPage,
} from './public-links.types'

export interface PublicLinksRepository {
  findActiveByMemoryId(memoryId: string): Promise<StoredPublicLink | null>
  upsertActive(params: {
    readonly memoryId: string
    readonly createdByUserId: string
    readonly accessMode: PublicLinkAccessMode
    readonly token: string
  }): Promise<StoredPublicLink>
  rotateActive(params: {
    readonly memoryId: string
    readonly createdByUserId: string
    readonly token: string
  }): Promise<StoredPublicLink>
  revokeActive(memoryId: string): Promise<void>
  findPublicMemoryByToken(params: {
    readonly token: string
    readonly limit: number
    readonly cursor?: string | undefined
  }): Promise<StoredPublicMemoryPage | null>
}
