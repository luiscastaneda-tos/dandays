import { z } from 'zod'
import { TAG_NAME_MAX_LENGTH } from './tags.service'

export const tagNameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, 'Write a tag name.')
  .max(TAG_NAME_MAX_LENGTH, `Use at most ${String(TAG_NAME_MAX_LENGTH)} characters.`)
  .meta({ description: 'Tag name stored in lowercase.', example: 'familia' })

export const tagSchema = z
  .object({
    id: z.uuid(),
    name: z.string().meta({ example: 'familia' }),
    personCount: z.number().int().nonnegative(),
  })
  .meta({ description: 'A tag owned by the active account.' })

export const tagListSchema = z
  .object({
    items: z.array(tagSchema),
  })
  .meta({ description: 'All tags in the active account, ordered alphabetically.' })

export const tagParamsSchema = z.object({
  tagId: z.uuid(),
})

export const tagBodySchema = z.object({
  name: tagNameSchema,
})
