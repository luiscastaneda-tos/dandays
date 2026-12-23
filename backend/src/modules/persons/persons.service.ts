import { AppError } from '../../shared/errors/app-error'
import {
  assertValidAvatarSize,
  AVATAR_READ_URL_TTL_SECONDS,
  type AvatarUploadRequest,
  buildAvatarPath,
  isAvatarPathInPrefix,
  personAvatarPrefix,
} from '../../shared/storage/avatar'
import type { FileStorage, SignedUpload } from '../../shared/storage/file-storage'
import type { PersonsRepository } from './persons.repository'
import { selectUpcomingBirthdays } from './upcoming-birthdays'

export const PERSON_FULL_NAME_MAX_LENGTH = 80
export const PERSON_NICKNAME_MAX_LENGTH = 50
export const PERSON_RELATIONSHIP_MAX_LENGTH = 50
export const PERSON_PHONE_MAX_LENGTH = 30
export const PERSON_EMAIL_MAX_LENGTH = 254
export const PERSON_LIFE_STATUSES = ['unknown', 'alive', 'deceased'] as const
export const PERSON_TAGS_MAX_COUNT = 20
export const PERSONS_DEFAULT_LIMIT = 50
export const PERSONS_MAX_LIMIT = 100
export const PERSONS_GRAPH_MAX_NODES = 150

export type PersonLifeStatus = (typeof PERSON_LIFE_STATUSES)[number]

export interface PersonTagSummary {
  readonly id: string
  readonly name: string
}

export interface LinkedUserSummary {
  readonly id: string
  readonly username: string
  readonly displayName: string
  readonly avatarUrl: string | null
}

export interface StoredLinkedUser {
  readonly id: string
  readonly username: string
  readonly displayName: string
  readonly avatarPath: string | null
}

export interface PendingLinkSummary {
  readonly linkRequestId: string
  readonly toUser: {
    readonly id: string
    readonly username: string
    readonly displayName: string
  }
  readonly sentAt: string
}

export interface StoredPerson {
  readonly id: string
  readonly fullName: string | null
  readonly nickname: string | null
  readonly relationship: string | null
  readonly birthday: string | null
  readonly lifeStatus: PersonLifeStatus
  readonly phone: string | null
  readonly email: string | null
  readonly avatarPath: string | null
  readonly linkedUser: StoredLinkedUser | null
  readonly pendingLink: PendingLinkSummary | null
  readonly tags: readonly PersonTagSummary[]
  readonly createdAt: string
  readonly updatedAt: string
}

export interface Person {
  readonly id: string
  readonly fullName: string | null
  readonly nickname: string | null
  readonly relationship: string | null
  readonly birthday: string | null
  readonly lifeStatus: PersonLifeStatus
  readonly phone: string | null
  readonly email: string | null
  readonly displayName: string
  readonly avatarUrl: string | null
  readonly hasCustomAvatar: boolean
  readonly linkedUser: LinkedUserSummary | null
  readonly pendingLink: PendingLinkSummary | null
  readonly tags: readonly PersonTagSummary[]
  readonly createdAt: string
  readonly updatedAt: string
}

export interface PersonsSummary {
  readonly total: number
  readonly linked: number
  readonly unlinked: number
}

export interface ListPersonsQuery {
  readonly q?: string | undefined
  readonly tagId?: string | undefined
  readonly linked?: boolean | undefined
  readonly limit: number
  readonly cursor?: string | undefined
}

export interface StoredListPersonsResult {
  readonly items: readonly StoredPerson[]
  readonly nextCursor: string | null
  readonly summary: PersonsSummary
}

export interface ListPersonsResult {
  readonly items: readonly Person[]
  readonly nextCursor: string | null
  readonly summary: PersonsSummary
}

export interface UpcomingBirthdaysQuery {
  readonly date: string
  readonly days: number
  readonly limit: number
}

export interface UpcomingBirthdayItem {
  readonly person: Person
  readonly nextBirthday: string
  readonly daysUntil: number
  readonly turnsAge: number
}

export interface CreatePersonInput {
  readonly fullName?: string | null | undefined
  readonly nickname?: string | null | undefined
  readonly relationship: string | null
  readonly birthday: string | null
  readonly lifeStatus: PersonLifeStatus
  readonly phone: string | null
  readonly email: string | null
  readonly avatarPath: string | null
  readonly tagIds: readonly string[]
}

export interface UpdatePersonInput {
  readonly fullName?: string | null | undefined
  readonly nickname?: string | null | undefined
  readonly relationship?: string | null | undefined
  readonly birthday?: string | null | undefined
  readonly lifeStatus?: PersonLifeStatus | undefined
  readonly phone?: string | null | undefined
  readonly email?: string | null | undefined
  readonly avatarPath?: string | null | undefined
  readonly tagIds?: readonly string[] | undefined
}

export type CreatePersonResult =
  | { readonly status: 'created'; readonly person: StoredPerson }
  | { readonly status: 'invalid_tags' }

export type UpdatePersonResult =
  | {
      readonly status: 'updated'
      readonly person: StoredPerson
      readonly previousAvatarPath: string | null
    }
  | { readonly status: 'not_found' }
  | { readonly status: 'name_required' }
  | { readonly status: 'invalid_tags' }

export type RemovePersonResult =
  | { readonly status: 'deleted'; readonly avatarPath: string | null }
  | { readonly status: 'not_found' }

export interface PersonsGraphQuery {
  readonly tagId?: string | undefined
}

export interface StoredGraphMe {
  readonly displayName: string
  readonly avatarPath: string | null
}

export interface StoredGraphNode {
  readonly personId: string
  readonly displayName: string
  readonly relationship: string | null
  readonly username: string | null
  readonly avatarPath: string | null
  readonly linked: boolean
}

export interface PersonsGraphEdge {
  readonly fromPersonId: string
  readonly toPersonId: string
}

export type LoadGraphResult =
  | {
      readonly status: 'ok'
      readonly me: StoredGraphMe
      readonly nodes: readonly StoredGraphNode[]
      readonly edges: readonly PersonsGraphEdge[]
      readonly truncated: boolean
    }
  | { readonly status: 'tag_not_found' }

export interface PersonsGraphNode {
  readonly personId: string
  readonly displayName: string
  readonly relationship: string | null
  readonly username: string | null
  readonly avatarUrl: string | null
  readonly linked: boolean
}

export interface PersonsGraph {
  readonly me: {
    readonly displayName: string
    readonly avatarUrl: string | null
  }
  readonly nodes: readonly PersonsGraphNode[]
  readonly edges: readonly PersonsGraphEdge[]
  readonly truncated: boolean
}

function uniqueIds(ids: readonly string[]): string[] {
  return [...new Set(ids)]
}

function collectAvatarPaths(persons: readonly StoredPerson[]): string[] {
  const paths: string[] = []
  for (const person of persons) {
    if (person.avatarPath !== null) {
      paths.push(person.avatarPath)
    }
    if (person.linkedUser?.avatarPath !== null && person.linkedUser?.avatarPath !== undefined) {
      paths.push(person.linkedUser.avatarPath)
    }
  }
  return paths
}

function normalizeOptionalName(value: string | null | undefined): string | null {
  if (value === undefined || value === null) {
    return null
  }
  const trimmed = value.trim()
  return trimmed === '' ? null : trimmed
}

function nameRequiredError(field: 'body.fullName' | 'body.nickname', message: string): AppError {
  return new AppError('VALIDATION_ERROR', {
    fields: [{ field, message }],
  })
}

function toPerson(stored: StoredPerson, signedUrls: ReadonlyMap<string, string>): Person {
  const displayName = stored.nickname ?? stored.fullName ?? stored.linkedUser?.displayName ?? ''
  const customAvatarUrl =
    stored.avatarPath === null ? null : (signedUrls.get(stored.avatarPath) ?? null)
  const linkedAvatarUrl =
    stored.linkedUser?.avatarPath === null || stored.linkedUser?.avatarPath === undefined
      ? null
      : (signedUrls.get(stored.linkedUser.avatarPath) ?? null)
  return {
    id: stored.id,
    fullName: stored.fullName,
    nickname: stored.nickname,
    relationship: stored.relationship,
    birthday: stored.birthday,
    lifeStatus: stored.lifeStatus,
    phone: stored.phone,
    email: stored.email,
    displayName,
    avatarUrl: customAvatarUrl ?? linkedAvatarUrl,
    hasCustomAvatar: stored.avatarPath !== null,
    linkedUser:
      stored.linkedUser === null
        ? null
        : {
            id: stored.linkedUser.id,
            username: stored.linkedUser.username,
            displayName: stored.linkedUser.displayName,
            avatarUrl: linkedAvatarUrl,
          },
    pendingLink: stored.pendingLink,
    tags: stored.tags,
    createdAt: stored.createdAt,
    updatedAt: stored.updatedAt,
  }
}

function invalidTagsError(): AppError {
  return new AppError('VALIDATION_ERROR', {
    fields: [
      {
        field: 'body.tagIds',
        message: 'One or more tags do not belong to your account. Refresh your tags and try again.',
      },
    ],
  })
}

function invalidAvatarPathError(): AppError {
  return new AppError('VALIDATION_ERROR', {
    fields: [
      {
        field: 'body.avatarPath',
        message:
          'This avatar does not belong to your account. Upload it with POST /api/v1/persons/avatar-upload and send the path it returns.',
      },
    ],
  })
}

export class PersonsService {
  constructor(
    private readonly repository: PersonsRepository,
    private readonly avatars: FileStorage,
  ) {}

  async list(accountId: string, query: ListPersonsQuery): Promise<ListPersonsResult> {
    const result = await this.repository.listByAccount(accountId, query)
    const signedUrls = await this.avatars.createSignedReadUrls(
      collectAvatarPaths(result.items),
      AVATAR_READ_URL_TTL_SECONDS,
    )
    return {
      items: result.items.map((person) => toPerson(person, signedUrls)),
      nextCursor: result.nextCursor,
      summary: result.summary,
    }
  }

  async upcomingBirthdays(
    accountId: string,
    query: UpcomingBirthdaysQuery,
  ): Promise<{ readonly items: readonly UpcomingBirthdayItem[] }> {
    const persons = await this.repository.listWithBirthday(accountId)
    const upcoming = selectUpcomingBirthdays({
      persons: persons.flatMap((person) =>
        person.birthday === null ? [] : [{ id: person.id, birthday: person.birthday }],
      ),
      today: query.date,
      days: query.days,
      limit: query.limit,
    })
    const byId = new Map(persons.map((person) => [person.id, person]))
    const chosen = upcoming.flatMap((entry) => {
      const person = byId.get(entry.personId)
      return person === undefined ? [] : [{ entry, person }]
    })
    const signedUrls = await this.avatars.createSignedReadUrls(
      collectAvatarPaths(chosen.map(({ person }) => person)),
      AVATAR_READ_URL_TTL_SECONDS,
    )
    return {
      items: chosen.map(({ entry, person }) => ({
        person: toPerson(person, signedUrls),
        nextBirthday: entry.nextBirthday,
        daysUntil: entry.daysUntil,
        turnsAge: entry.turnsAge,
      })),
    }
  }

  async getById(accountId: string, personId: string): Promise<Person> {
    const person = await this.repository.findById(accountId, personId)
    if (person === null) {
      throw new AppError('NOT_FOUND', { resource: 'person' })
    }
    return this.present(person)
  }

  async create(accountId: string, input: CreatePersonInput): Promise<Person> {
    const fullName = normalizeOptionalName(input.fullName)
    const nickname = normalizeOptionalName(input.nickname)
    if (fullName === null && nickname === null) {
      throw nameRequiredError('body.fullName', 'Write a full name or a nickname.')
    }
    if (
      input.avatarPath !== null &&
      !isAvatarPathInPrefix(personAvatarPrefix(accountId), input.avatarPath)
    ) {
      throw invalidAvatarPathError()
    }
    const result = await this.repository.create(accountId, {
      ...input,
      fullName,
      nickname,
      tagIds: uniqueIds(input.tagIds),
    })
    switch (result.status) {
      case 'created':
        return this.present(result.person)
      case 'invalid_tags':
        throw invalidTagsError()
    }
  }

  async update(accountId: string, personId: string, input: UpdatePersonInput): Promise<Person> {
    if (
      input.avatarPath !== undefined &&
      input.avatarPath !== null &&
      !isAvatarPathInPrefix(personAvatarPrefix(accountId), input.avatarPath)
    ) {
      throw invalidAvatarPathError()
    }
    const normalized: UpdatePersonInput = {
      ...input,
      ...(input.fullName === undefined ? {} : { fullName: normalizeOptionalName(input.fullName) }),
      ...(input.nickname === undefined ? {} : { nickname: normalizeOptionalName(input.nickname) }),
      ...(input.tagIds === undefined ? {} : { tagIds: uniqueIds(input.tagIds) }),
    }
    const result = await this.repository.update(accountId, personId, normalized)
    switch (result.status) {
      case 'updated': {
        if (
          input.avatarPath !== undefined &&
          result.previousAvatarPath !== null &&
          result.previousAvatarPath !== input.avatarPath
        ) {
          await this.avatars.delete(result.previousAvatarPath)
        }
        return this.present(result.person)
      }
      case 'not_found':
        throw new AppError('NOT_FOUND', { resource: 'person' })
      case 'name_required':
        throw nameRequiredError(
          normalized.fullName === null && normalized.nickname !== null
            ? 'body.fullName'
            : 'body.nickname',
          'A full name or nickname is required until this person is linked to an account.',
        )
      case 'invalid_tags':
        throw invalidTagsError()
    }
  }

  async remove(accountId: string, personId: string): Promise<void> {
    const result = await this.repository.remove(accountId, personId)
    if (result.status === 'not_found') {
      throw new AppError('NOT_FOUND', { resource: 'person' })
    }
    if (result.avatarPath !== null) {
      await this.avatars.delete(result.avatarPath)
    }
  }

  async createAvatarUpload(accountId: string, request: AvatarUploadRequest): Promise<SignedUpload> {
    assertValidAvatarSize(request.sizeBytes)
    return await this.avatars.createSignedUploadUrl(
      buildAvatarPath(personAvatarPrefix(accountId), request.contentType),
    )
  }

  async getGraph(
    callerUserId: string,
    accountId: string,
    query: PersonsGraphQuery,
  ): Promise<PersonsGraph> {
    const result = await this.repository.loadGraph(
      callerUserId,
      accountId,
      query.tagId,
      PERSONS_GRAPH_MAX_NODES,
    )
    if (result.status === 'tag_not_found') {
      throw new AppError('NOT_FOUND', { resource: 'tag' })
    }
    const avatarPaths: string[] = []
    if (result.me.avatarPath !== null) {
      avatarPaths.push(result.me.avatarPath)
    }
    for (const node of result.nodes) {
      if (node.avatarPath !== null) {
        avatarPaths.push(node.avatarPath)
      }
    }
    const signedUrls = await this.avatars.createSignedReadUrls(
      avatarPaths,
      AVATAR_READ_URL_TTL_SECONDS,
    )
    const sortedNodes = [...result.nodes].sort((left, right) => {
      const byName = left.displayName.localeCompare(right.displayName, 'es', {
        sensitivity: 'base',
      })
      return byName !== 0 ? byName : left.personId.localeCompare(right.personId)
    })
    return {
      me: {
        displayName: result.me.displayName,
        avatarUrl:
          result.me.avatarPath === null ? null : (signedUrls.get(result.me.avatarPath) ?? null),
      },
      nodes: sortedNodes.map((node) => ({
        personId: node.personId,
        displayName: node.displayName,
        relationship: node.relationship,
        username: node.username,
        avatarUrl: node.avatarPath === null ? null : (signedUrls.get(node.avatarPath) ?? null),
        linked: node.linked,
      })),
      edges: result.edges,
      truncated: result.truncated,
    }
  }

  private async present(person: StoredPerson): Promise<Person> {
    const signedUrls = await this.avatars.createSignedReadUrls(
      collectAvatarPaths([person]),
      AVATAR_READ_URL_TTL_SECONDS,
    )
    return toPerson(person, signedUrls)
  }
}
