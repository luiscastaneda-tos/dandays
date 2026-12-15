import type { SharedByOwnerResult, SharedGroupsResult, SharedService } from './shared.service'

export class SharedController {
  constructor(private readonly service: SharedService) {}

  listGroups(
    viewerUserId: string,
    viewerAccountId: string,
    query: { readonly limit: number; readonly cursor?: string | undefined },
  ): Promise<SharedGroupsResult> {
    return this.service.listGroups(viewerUserId, viewerAccountId, query)
  }

  listByOwner(
    viewerUserId: string,
    viewerAccountId: string,
    ownerUserId: string,
    query: { readonly limit: number; readonly cursor?: string | undefined },
  ): Promise<SharedByOwnerResult> {
    return this.service.listByOwner(viewerUserId, viewerAccountId, ownerUserId, query)
  }
}
