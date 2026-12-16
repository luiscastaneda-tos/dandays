import type { SearchScope, StoredSearchResult } from './search.types'

export interface SearchRepositoryParams {
  readonly viewerUserId: string
  readonly viewerAccountId: string
  readonly query: string
  readonly scope: SearchScope
  readonly limit: number
  readonly cursor?: string | undefined
}

export interface SearchRepository {
  search(params: SearchRepositoryParams): Promise<StoredSearchResult>
}
