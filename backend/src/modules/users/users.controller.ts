import type { UserSearchHit, UsersService } from './users.service'

export interface UserSearchQuery {
  readonly q: string
  readonly limit: number
}

export class UsersController {
  constructor(private readonly service: UsersService) {}

  search = async (
    callerUserId: string,
    accountId: string,
    query: UserSearchQuery,
  ): Promise<{ items: readonly UserSearchHit[] }> => ({
    items: await this.service.search(callerUserId, accountId, query.q, query.limit),
  })
}
