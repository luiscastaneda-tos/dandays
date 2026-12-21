import type { paths } from '@/lib/api/schema'

type GetPublicMemoryOperation = paths['/api/v1/public/memories/{token}']['get']

export type PublicMemoryQueryParams = NonNullable<GetPublicMemoryOperation['parameters']['query']>

export type PublicMemoryResponse =
  GetPublicMemoryOperation['responses'][200]['content']['application/json']

export type PublicMemoryDetails = PublicMemoryResponse['memory']

export type PublicMemoryEmotion = NonNullable<PublicMemoryDetails['emotion']>

export type PublicMemoryMedia = PublicMemoryResponse['media']

export type PublicMemoryMediaItem = PublicMemoryMedia['items'][number]

export type PublicMemoryMediaKind = PublicMemoryMediaItem['kind']

export type PublicMemoryLoadResult =
  | { status: 'ok'; data: PublicMemoryResponse }
  | { status: 'not_found' }
  | { status: 'rate_limited'; retryAfterSeconds: number }
  | { status: 'error' }
