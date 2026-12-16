import type { paths } from '@/lib/api/schema'

export type PrivacySettings =
  paths['/api/v1/me/privacy']['get']['responses'][200]['content']['application/json']

export type PrivacyUpdateBody =
  paths['/api/v1/me/privacy']['patch']['requestBody']['content']['application/json']

export type FindableBy = PrivacySettings['findableBy']

export type LinkRequestsPolicy = PrivacySettings['linkRequests']

export type PrivacyCardKey = 'findableBy' | 'linkRequests' | 'showNetwork'
