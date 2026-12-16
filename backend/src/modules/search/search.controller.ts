import type { SearchService } from './search.service'
import type { SearchQueryInput, SearchResult } from './search.types'

export class SearchController {
  constructor(private readonly service: SearchService) {}

  search = (
    viewerUserId: string,
    viewerAccountId: string,
    query: SearchQueryInput,
  ): Promise<SearchResult> => this.service.search(viewerUserId, viewerAccountId, query)
}
