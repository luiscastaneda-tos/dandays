import { z } from 'zod'
import { PERSON_RELATION_FORMS, PERSON_RELATION_KINDS } from '../../shared/persons/relation-catalog'

export const personRelationsParamsSchema = z.object({
  personId: z.uuid(),
})

export const personRelationItemParamsSchema = z.object({
  personId: z.uuid(),
  relationId: z.uuid(),
})

export const personRelationKindSchema = z.enum(PERSON_RELATION_KINDS).meta({
  description: 'Relation kind from the active person perspective.',
  example: 'parent',
})

export const personRelationFormSchema = z.enum(PERSON_RELATION_FORMS).meta({
  description: 'Grammatical label form: f (feminine), m (masculine), or n (neutral).',
  example: 'n',
})

export const createPersonRelationBodySchema = z.object({
  relatedPersonId: z.uuid(),
  kind: personRelationKindSchema,
  form: personRelationFormSchema.default('n'),
  inverseForm: personRelationFormSchema.default('n'),
})

export const updatePersonRelationBodySchema = z
  .object({
    kind: personRelationKindSchema.optional(),
    form: personRelationFormSchema.optional(),
    inverseForm: personRelationFormSchema.optional(),
  })
  .refine(
    (data) => data.kind !== undefined || data.form !== undefined || data.inverseForm !== undefined,
    { error: 'Send at least one field to update.' },
  )

export const personRelationOtherSchema = z.object({
  personId: z.uuid(),
  nickname: z.string().meta({ example: 'Armando' }),
  avatarUrl: z.url().nullable(),
  hasAccount: z.boolean(),
})

export const personRelationItemSchema = z
  .object({
    relationId: z.uuid(),
    other: personRelationOtherSchema,
    kind: personRelationKindSchema,
    form: personRelationFormSchema,
    inverseForm: personRelationFormSchema,
  })
  .meta({ description: 'A relation between two persons from the requested person perspective.' })

export const personRelationsListSchema = z
  .object({
    items: z.array(personRelationItemSchema),
    count: z.number().int().nonnegative(),
  })
  .meta({ description: 'All relations involving the requested person.' })
