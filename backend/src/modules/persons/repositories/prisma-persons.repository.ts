import type { Prisma, PrismaClient } from '../../../generated/prisma/client'
import type { PersonsRepository } from '../persons.repository'
import type {
  CreatePersonInput,
  CreatePersonResult,
  ListPersonsQuery,
  RemovePersonResult,
  StoredListPersonsResult,
  StoredPerson,
  UpdatePersonInput,
  UpdatePersonResult,
} from '../persons.service'

const PERSON_SELECT = {
  id: true,
  nickname: true,
  relationship: true,
  birthday: true,
  avatarPath: true,
  createdAt: true,
  updatedAt: true,
  linkedUser: {
    select: {
      id: true,
      username: true,
      displayName: true,
      avatarPath: true,
    },
  },
  linkRequests: {
    where: { status: 'pending' as const },
    take: 1,
    select: {
      id: true,
      createdAt: true,
      toUser: {
        select: {
          id: true,
          username: true,
          displayName: true,
        },
      },
    },
  },
  tags: {
    orderBy: { tag: { name: 'asc' as const } },
    select: {
      tag: {
        select: { id: true, name: true },
      },
    },
  },
} satisfies Prisma.PersonSelect

type PersonRow = Prisma.PersonGetPayload<{ select: typeof PERSON_SELECT }>

function formatBirthday(date: Date | null): string | null {
  return date === null ? null : date.toISOString().slice(0, 10)
}

function parseBirthday(value: string | null): Date | null {
  return value === null ? null : new Date(`${value}T00:00:00.000Z`)
}

function mapPerson(row: PersonRow): StoredPerson {
  const pending = row.linkRequests[0]
  return {
    id: row.id,
    nickname: row.nickname,
    relationship: row.relationship,
    birthday: formatBirthday(row.birthday),
    avatarPath: row.avatarPath,
    linkedUser: row.linkedUser,
    pendingLink:
      pending === undefined
        ? null
        : {
            linkRequestId: pending.id,
            toUser: pending.toUser,
            sentAt: pending.createdAt.toISOString(),
          },
    tags: row.tags.map((entry) => entry.tag),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

function buildWhere(accountId: string, query: ListPersonsQuery): Prisma.PersonWhereInput {
  const where: Prisma.PersonWhereInput = { accountId }
  if (query.linked === true) {
    where.linkedUserId = { not: null }
  } else if (query.linked === false) {
    where.linkedUserId = null
  }
  if (query.tagId !== undefined) {
    where.tags = { some: { tagId: query.tagId } }
  }
  if (query.q !== undefined && query.q !== '') {
    where.OR = [
      { nickname: { contains: query.q, mode: 'insensitive' } },
      { relationship: { contains: query.q, mode: 'insensitive' } },
      { linkedUser: { displayName: { contains: query.q, mode: 'insensitive' } } },
      { linkedUser: { username: { contains: query.q, mode: 'insensitive' } } },
    ]
  }
  return where
}

export class PrismaPersonsRepository implements PersonsRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async listByAccount(
    accountId: string,
    query: ListPersonsQuery,
  ): Promise<StoredListPersonsResult> {
    const where = buildWhere(accountId, query)
    const [rows, total, linked] = await Promise.all([
      this.prisma.person.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        ...(query.cursor === undefined ? {} : { cursor: { id: query.cursor }, skip: 1 }),
        take: query.limit + 1,
        select: PERSON_SELECT,
      }),
      this.prisma.person.count({ where: { accountId } }),
      this.prisma.person.count({ where: { accountId, linkedUserId: { not: null } } }),
    ])
    const hasMore = rows.length > query.limit
    const pageRows = hasMore ? rows.slice(0, query.limit) : rows
    const nextCursor = hasMore ? (pageRows.at(-1)?.id ?? null) : null
    return {
      items: pageRows.map(mapPerson),
      nextCursor,
      summary: { total, linked, unlinked: total - linked },
    }
  }

  async listWithBirthday(accountId: string): Promise<readonly StoredPerson[]> {
    const rows = await this.prisma.person.findMany({
      where: { accountId, birthday: { not: null } },
      select: PERSON_SELECT,
    })
    return rows.map(mapPerson)
  }

  async findById(accountId: string, personId: string): Promise<StoredPerson | null> {
    const row = await this.prisma.person.findUnique({
      where: { id_accountId: { id: personId, accountId } },
      select: PERSON_SELECT,
    })
    return row === null ? null : mapPerson(row)
  }

  async create(accountId: string, input: CreatePersonInput): Promise<CreatePersonResult> {
    return this.prisma.$transaction(async (tx) => {
      if (input.tagIds.length > 0) {
        const ownedCount = await tx.tag.count({
          where: { accountId, id: { in: [...input.tagIds] } },
        })
        if (ownedCount !== input.tagIds.length) {
          return { status: 'invalid_tags' }
        }
      }
      const created = await tx.person.create({
        data: {
          accountId,
          nickname: input.nickname,
          relationship: input.relationship,
          birthday: parseBirthday(input.birthday),
          avatarPath: input.avatarPath,
          ...(input.tagIds.length === 0
            ? {}
            : {
                tags: {
                  create: input.tagIds.map((tagId) => ({ tagId })),
                },
              }),
        },
        select: PERSON_SELECT,
      })
      return { status: 'created', person: mapPerson(created) }
    })
  }

  async update(
    accountId: string,
    personId: string,
    input: UpdatePersonInput,
  ): Promise<UpdatePersonResult> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.person.findUnique({
        where: { id_accountId: { id: personId, accountId } },
        select: { id: true, linkedUserId: true, avatarPath: true },
      })
      if (existing === null) {
        return { status: 'not_found' }
      }
      if (input.nickname === null && existing.linkedUserId === null) {
        return { status: 'nickname_required' }
      }
      if (input.tagIds !== undefined && input.tagIds.length > 0) {
        const ownedCount = await tx.tag.count({
          where: { accountId, id: { in: [...input.tagIds] } },
        })
        if (ownedCount !== input.tagIds.length) {
          return { status: 'invalid_tags' }
        }
      }
      if (input.tagIds !== undefined) {
        await tx.personTag.deleteMany({ where: { personId, accountId } })
      }
      const data: Prisma.PersonUpdateInput = {
        ...(input.nickname === undefined ? {} : { nickname: input.nickname }),
        ...(input.relationship === undefined ? {} : { relationship: input.relationship }),
        ...(input.birthday === undefined ? {} : { birthday: parseBirthday(input.birthday) }),
        ...(input.avatarPath === undefined ? {} : { avatarPath: input.avatarPath }),
        ...(input.tagIds === undefined || input.tagIds.length === 0
          ? {}
          : {
              tags: {
                create: input.tagIds.map((tagId) => ({ tagId })),
              },
            }),
      }
      const updated = await tx.person.update({
        where: { id_accountId: { id: personId, accountId } },
        data,
        select: PERSON_SELECT,
      })
      return {
        status: 'updated',
        person: mapPerson(updated),
        previousAvatarPath: existing.avatarPath,
      }
    })
  }

  async remove(accountId: string, personId: string): Promise<RemovePersonResult> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.person.findUnique({
        where: { id_accountId: { id: personId, accountId } },
        select: { avatarPath: true },
      })
      if (existing === null) {
        return { status: 'not_found' }
      }
      await tx.person.delete({
        where: { id_accountId: { id: personId, accountId } },
      })
      return { status: 'deleted', avatarPath: existing.avatarPath }
    })
  }
}
