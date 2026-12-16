import { z } from 'zod'
import {
  normalizeUserSearchQuery,
  USER_SEARCH_DEFAULT_LIMIT,
  USER_SEARCH_MAX_LENGTH,
  USER_SEARCH_MAX_LIMIT,
  USER_SEARCH_MIN_LENGTH,
} from './users.service'

export const userSearchQuerySchema = z.object({
  q: z
    .string()
    .transform(normalizeUserSearchQuery)
    .pipe(
      z
        .string()
        .min(
          USER_SEARCH_MIN_LENGTH,
          `Write at least ${String(USER_SEARCH_MIN_LENGTH)} characters to search.`,
        )
        .max(USER_SEARCH_MAX_LENGTH),
    ),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(USER_SEARCH_MAX_LIMIT)
    .default(USER_SEARCH_DEFAULT_LIMIT),
})

export const userSearchHitSchema = z.object({
  id: z.uuid(),
  username: z.string().meta({ example: 'ana.ruiz' }),
  displayName: z.string().meta({ example: 'Ana Ruiz' }),
  avatarUrl: z.url().nullable(),
  personId: z.uuid().nullable(),
  relationStatus: z.enum(['none', 'linked', 'outgoing_pending', 'incoming_pending']),
  linkRequestId: z.uuid().nullable(),
  acceptsRequests: z.boolean(),
})

export const userSearchResponseSchema = z
  .object({
    items: z.array(userSearchHitSchema),
  })
  .meta({ description: 'Dandays users matching the search query.' })
