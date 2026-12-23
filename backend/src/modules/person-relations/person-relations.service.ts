import { AppError } from '../../shared/errors/app-error'
import {
  inverseRelationKind,
  type PersonRelationFormValue,
  type PersonRelationKind,
  relationSortOrder,
} from '../../shared/persons/relation-catalog'
import { AVATAR_READ_URL_TTL_SECONDS } from '../../shared/storage/avatar'
import type { FileStorage } from '../../shared/storage/file-storage'
import type { PersonRelationsRepository } from './person-relations.repository'
import type {
  CreatePersonRelationInput,
  ListPersonRelationsResult,
  PersonRelationItem,
  StoredPersonRelation,
  StoredRelationPerson,
  StoredUpdatePersonRelationInput,
  UpdatePersonRelationInput,
} from './person-relations.types'

interface Perspective {
  readonly relationId: string
  readonly other: StoredRelationPerson
  readonly kind: PersonRelationKind
  readonly form: PersonRelationFormValue
  readonly inverseForm: PersonRelationFormValue
}

function resolveAvatarPath(person: StoredRelationPerson): string | null {
  return person.avatarPath ?? person.linkedUser?.avatarPath ?? null
}

function resolveDisplayName(person: StoredRelationPerson): string {
  return person.nickname ?? person.fullName ?? person.linkedUser?.displayName ?? ''
}

function resolvePerspective(viewerPersonId: string, relation: StoredPersonRelation): Perspective {
  const inverted = relation.relatedPersonId === viewerPersonId
  return {
    relationId: relation.id,
    other: inverted ? relation.person : relation.relatedPerson,
    kind: inverted ? inverseRelationKind(relation.kind) : relation.kind,
    form: inverted ? relation.personForm : relation.relatedForm,
    inverseForm: inverted ? relation.relatedForm : relation.personForm,
  }
}

function toItem(
  perspective: Perspective,
  signedUrls: ReadonlyMap<string, string>,
): PersonRelationItem {
  const avatarPath = resolveAvatarPath(perspective.other)
  return {
    relationId: perspective.relationId,
    other: {
      personId: perspective.other.id,
      nickname: resolveDisplayName(perspective.other),
      avatarUrl: avatarPath === null ? null : (signedUrls.get(avatarPath) ?? null),
      hasAccount: perspective.other.linkedUserId !== null,
    },
    kind: perspective.kind,
    form: perspective.form,
    inverseForm: perspective.inverseForm,
  }
}

function compareItems(left: PersonRelationItem, right: PersonRelationItem): number {
  const byOrder = relationSortOrder(left.kind) - relationSortOrder(right.kind)
  if (byOrder !== 0) {
    return byOrder
  }
  const byName = left.other.nickname.localeCompare(right.other.nickname, 'es', {
    sensitivity: 'base',
  })
  return byName !== 0 ? byName : left.relationId.localeCompare(right.relationId)
}

function collectAvatarPaths(perspectives: readonly Perspective[]): string[] {
  const paths: string[] = []
  for (const perspective of perspectives) {
    const path = resolveAvatarPath(perspective.other)
    if (path !== null) {
      paths.push(path)
    }
  }
  return paths
}

export class PersonRelationsService {
  constructor(
    private readonly repository: PersonRelationsRepository,
    private readonly avatars: FileStorage,
  ) {}

  async list(accountId: string, personId: string): Promise<ListPersonRelationsResult> {
    const outcome = await this.repository.listForPerson(accountId, personId)
    if (outcome.status === 'person_not_found') {
      throw new AppError('NOT_FOUND', { resource: 'person' })
    }
    const items = await this.presentMany(personId, outcome.relations)
    items.sort(compareItems)
    return { items, count: items.length }
  }

  async create(
    accountId: string,
    personId: string,
    input: CreatePersonRelationInput,
  ): Promise<PersonRelationItem> {
    if (input.relatedPersonId === personId) {
      throw new AppError('VALIDATION_ERROR', {
        fields: [
          {
            field: 'body.relatedPersonId',
            message: 'A person cannot have a relation with themselves.',
          },
        ],
      })
    }
    const outcome = await this.repository.create(accountId, personId, input)
    switch (outcome.status) {
      case 'created':
        return this.presentOne(personId, outcome.relation)
      case 'person_not_found':
        throw new AppError('NOT_FOUND', { resource: 'person' })
      case 'related_person_not_found':
        throw new AppError('VALIDATION_ERROR', {
          fields: [
            {
              field: 'body.relatedPersonId',
              message: 'The selected person does not belong to your account.',
            },
          ],
        })
      case 'already_exists':
        throw new AppError('PERSON_RELATION_EXISTS', { relationId: outcome.relationId })
    }
  }

  async update(
    accountId: string,
    personId: string,
    relationId: string,
    input: UpdatePersonRelationInput,
  ): Promise<PersonRelationItem> {
    const existing = await this.repository.findByIdForPerson(accountId, personId, relationId)
    if (existing === null) {
      throw new AppError('NOT_FOUND', { resource: 'person relation' })
    }
    const inverted = existing.relatedPersonId === personId
    const storedInput: StoredUpdatePersonRelationInput = {
      ...(input.kind === undefined
        ? {}
        : { kind: inverted ? inverseRelationKind(input.kind) : input.kind }),
      ...(input.form === undefined
        ? {}
        : inverted
          ? { personForm: input.form }
          : { relatedForm: input.form }),
      ...(input.inverseForm === undefined
        ? {}
        : inverted
          ? { relatedForm: input.inverseForm }
          : { personForm: input.inverseForm }),
    }
    const updated = await this.repository.update(accountId, relationId, storedInput)
    if (updated === null) {
      throw new AppError('NOT_FOUND', { resource: 'person relation' })
    }
    return this.presentOne(personId, updated)
  }

  async remove(accountId: string, personId: string, relationId: string): Promise<void> {
    const deleted = await this.repository.remove(accountId, personId, relationId)
    if (!deleted) {
      throw new AppError('NOT_FOUND', { resource: 'person relation' })
    }
  }

  private async presentOne(
    viewerPersonId: string,
    relation: StoredPersonRelation,
  ): Promise<PersonRelationItem> {
    const [item] = await this.presentMany(viewerPersonId, [relation])
    if (item === undefined) {
      throw new Error('Failed to present person relation.')
    }
    return item
  }

  private async presentMany(
    viewerPersonId: string,
    relations: readonly StoredPersonRelation[],
  ): Promise<PersonRelationItem[]> {
    const perspectives = relations.map((relation) => resolvePerspective(viewerPersonId, relation))
    const signedUrls = await this.avatars.createSignedReadUrls(
      collectAvatarPaths(perspectives),
      AVATAR_READ_URL_TTL_SECONDS,
    )
    return perspectives.map((perspective) => toItem(perspective, signedUrls))
  }
}
