import { AVATAR_READ_URL_TTL_SECONDS } from '../../shared/storage/avatar'
import type { FileStorage } from '../../shared/storage/file-storage'
import type { UsersRepository } from './users.repository'

export const USER_SEARCH_MIN_LENGTH = 2
export const USER_DISPLAY_NAME_SEARCH_MIN_LENGTH = 3
export const USER_SEARCH_MAX_LENGTH = 50
export const USER_SEARCH_DEFAULT_LIMIT = 10
export const USER_SEARCH_MAX_LIMIT = 20

export function normalizeUserSearchQuery(value: string): string {
  return value.trim().replace(/^@+/, '')
}

export interface UserSearchCriteria {
  readonly excludeUserId: string
  readonly accountId: string
  readonly usernamePrefix: string
  readonly displayNameQuery: string | null
  readonly limit: number
}

export type UserRelationStatus = 'none' | 'linked' | 'outgoing_pending' | 'incoming_pending'

export interface StoredUserSearchHit {
  readonly id: string
  readonly username: string
  readonly displayName: string
  readonly avatarPath: string | null
  readonly personId: string | null
  readonly relationStatus: UserRelationStatus
  readonly linkRequestId: string | null
  readonly acceptsRequests: boolean
}

export interface UserSearchHit {
  readonly id: string
  readonly username: string
  readonly displayName: string
  readonly avatarUrl: string | null
  readonly personId: string | null
  readonly relationStatus: UserRelationStatus
  readonly linkRequestId: string | null
  readonly acceptsRequests: boolean
}

export class UsersService {
  constructor(
    private readonly repository: UsersRepository,
    private readonly avatars: FileStorage,
  ) {}

  async search(
    callerUserId: string,
    accountId: string,
    rawQuery: string,
    limit: number,
  ): Promise<readonly UserSearchHit[]> {
    const query = normalizeUserSearchQuery(rawQuery)
    const criteria: UserSearchCriteria = {
      excludeUserId: callerUserId,
      accountId,
      usernamePrefix: query.toLowerCase(),
      displayNameQuery: query.length >= USER_DISPLAY_NAME_SEARCH_MIN_LENGTH ? query : null,
      limit,
    }
    const hits = await this.repository.searchByCriteria(criteria)
    const avatarPaths = hits.flatMap((hit) => (hit.avatarPath === null ? [] : [hit.avatarPath]))
    const signedUrls = await this.avatars.createSignedReadUrls(
      avatarPaths,
      AVATAR_READ_URL_TTL_SECONDS,
    )
    return hits.map((hit) => ({
      id: hit.id,
      username: hit.username,
      displayName: hit.displayName,
      avatarUrl: hit.avatarPath === null ? null : (signedUrls.get(hit.avatarPath) ?? null),
      personId: hit.personId,
      relationStatus: hit.relationStatus,
      linkRequestId: hit.linkRequestId,
      acceptsRequests: hit.acceptsRequests,
    }))
  }
}
