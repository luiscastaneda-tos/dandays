import type { StoredSharedByOwnerResult, StoredSharedGroupsResult } from './shared.service'

export interface SharedRepository {
  listGroups(params: {
    readonly viewerUserId: string
    readonly viewerAccountId: string
    readonly limit: number
    readonly cursor?: string | undefined
  }): Promise<StoredSharedGroupsResult>
  listByOwner(params: {
    readonly viewerUserId: string
    readonly viewerAccountId: string
    readonly ownerUserId: string
    readonly limit: number
    readonly cursor?: string | undefined
  }): Promise<StoredSharedByOwnerResult | null>
}
