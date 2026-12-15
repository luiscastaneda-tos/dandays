import type { StoredUserSearchHit, UserSearchCriteria } from './users.service'

export interface UsersRepository {
  searchByCriteria(criteria: UserSearchCriteria): Promise<readonly StoredUserSearchHit[]>
}
