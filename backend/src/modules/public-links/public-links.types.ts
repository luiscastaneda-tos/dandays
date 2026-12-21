import type { MediaKindValue } from '../../shared/storage/media-rules'

export const PUBLIC_LINK_TOKEN_REGEX = /^[A-Za-z0-9_-]{22}$/

export type PublicLinkAccessMode = 'view_only' | 'contribute'

export type PublicMemoryEmotion = 'happy' | 'sad' | 'angry' | 'nostalgic' | 'grateful' | 'excited'

export interface StoredPublicLink {
  readonly id: string
  readonly token: string
  readonly accessMode: PublicLinkAccessMode
  readonly createdAt: string
}

export interface PublicLinkSummary {
  readonly id: string
  readonly token: string
  readonly url: string
  readonly accessMode: PublicLinkAccessMode
  readonly createdAt: string
}

export interface PublicLinkResponse {
  readonly link: PublicLinkSummary | null
}

export interface StoredPublicMediaItem {
  readonly id: string
  readonly kind: MediaKindValue
  readonly storageKey: string
}

export interface StoredPublicMemoryPage {
  readonly memory: {
    readonly title: string
    readonly happenedAt: string | null
    readonly place: string | null
    readonly emotion: PublicMemoryEmotion | null
    readonly description: string | null
    readonly sharedByDisplayName: string
  }
  readonly media: {
    readonly items: readonly StoredPublicMediaItem[]
    readonly total: number
    readonly nextCursor: string | null
  }
}

export interface PublicMediaItem {
  readonly id: string
  readonly kind: MediaKindValue
  readonly url: string
  readonly expiresAt: string
}

export interface PublicMemoryResponse {
  readonly memory: {
    readonly title: string
    readonly happenedAt: string | null
    readonly place: string | null
    readonly emotion: PublicMemoryEmotion | null
    readonly description: string | null
    readonly sharedBy: {
      readonly displayName: string
    }
  }
  readonly media: {
    readonly items: readonly PublicMediaItem[]
    readonly total: number
    readonly nextCursor: string | null
  }
}
