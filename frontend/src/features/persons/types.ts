import type { paths } from '@/lib/api/schema'

export type PersonsListData =
  paths['/api/v1/persons']['get']['responses'][200]['content']['application/json']

export type PersonItem = PersonsListData['items'][number]

export type PersonLifeStatus = PersonItem['lifeStatus']

export type TagsListData =
  paths['/api/v1/tags']['get']['responses'][200]['content']['application/json']

export type TagItem = TagsListData['items'][number]

export type UserSearchResponse =
  paths['/api/v1/users/search']['get']['responses'][200]['content']['application/json']

export type UserSearchHit = UserSearchResponse['items'][number]

export type LinkRequestDetail =
  paths['/api/v1/link-requests/{id}']['get']['responses'][200]['content']['application/json']

export type CreatedPersonWithLink =
  paths['/api/v1/persons/link-requests']['post']['responses'][201]['content']['application/json']

export type PendingLinkResult =
  paths['/api/v1/persons/{personId}/link-request']['post']['responses'][201]['content']['application/json']

export type PersonMemoriesData =
  paths['/api/v1/persons/{personId}/memories']['get']['responses'][200]['content']['application/json']

export type PersonMemoryItem = PersonMemoriesData['items'][number]

export type PersonMemoriesFilter = 'all' | 'me' | 'them'

export type AccountFilter = 'all' | 'linked' | 'unlinked'

export type PersonsFilters = {
  q: string
  tagId: string
  account: AccountFilter
}

export type UpcomingBirthdaysData =
  paths['/api/v1/persons/birthdays']['get']['responses'][200]['content']['application/json']

export type UpcomingBirthdayItem = UpcomingBirthdaysData['items'][number]

export type PersonsGraphData =
  paths['/api/v1/persons/graph']['get']['responses'][200]['content']['application/json']

export type PersonsGraphNode = PersonsGraphData['nodes'][number]

export type PersonsGraphEdge = PersonsGraphData['edges'][number]

export type PersonRelationsListData =
  paths['/api/v1/persons/{personId}/relations']['get']['responses'][200]['content']['application/json']

export type PersonRelationItem = PersonRelationsListData['items'][number]

export type CreatePersonRelationOutcome =
  { status: 'created'; relation: PersonRelationItem } | { status: 'exists'; relationId: string }
