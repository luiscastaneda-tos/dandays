import { Prisma, type PrismaClient } from '../../../generated/prisma/client'
import type { PersonsRepository } from '../persons.repository'
import type {
  CreatePersonInput,
  CreatePersonResult,
  ListPersonsQuery,
  LoadGraphResult,
  PersonsGraphEdge,
  RemovePersonResult,
  StoredGraphNode,
  StoredListPersonsResult,
  StoredPerson,
  UpdatePersonInput,
  UpdatePersonResult,
} from '../persons.service'

const PERSON_SELECT = {
  id: true,
  fullName: true,
  nickname: true,
  relationship: true,
  birthday: true,
  lifeStatus: true,
  phone: true,
  email: true,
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
    fullName: row.fullName,
    nickname: row.nickname,
    relationship: row.relationship,
    birthday: formatBirthday(row.birthday),
    lifeStatus: row.lifeStatus,
    phone: row.phone,
    email: row.email,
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
      { fullName: { contains: query.q, mode: 'insensitive' } },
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
      where: { accountId, birthday: { not: null }, lifeStatus: { not: 'deceased' } },
      select: PERSON_SELECT,
    })
    return rows.map(mapPerson)
  }

  async loadGraph(
    callerUserId: string,
    accountId: string,
    tagId: string | undefined,
    maxNodes: number,
  ): Promise<LoadGraphResult> {
    if (tagId !== undefined) {
      const tag = await this.prisma.tag.findUnique({
        where: { id_accountId: { id: tagId, accountId } },
        select: { id: true },
      })
      if (tag === null) {
        return { status: 'tag_not_found' }
      }
    }
    const [meRow, personRows] = await Promise.all([
      this.prisma.user.findUniqueOrThrow({
        where: { id: callerUserId },
        select: { displayName: true, avatarPath: true },
      }),
      this.prisma.person.findMany({
        where: {
          accountId,
          ...(tagId === undefined ? {} : { tags: { some: { tagId } } }),
        },
        select: {
          id: true,
          fullName: true,
          nickname: true,
          relationship: true,
          avatarPath: true,
          linkedUserId: true,
          linkedUser: {
            select: {
              username: true,
              displayName: true,
              avatarPath: true,
            },
          },
        },
      }),
    ])
    const allNodes: StoredGraphNode[] = personRows.map((row) => ({
      personId: row.id,
      displayName: row.nickname ?? row.fullName ?? row.linkedUser?.displayName ?? '',
      relationship: row.relationship,
      username: row.linkedUser?.username ?? null,
      avatarPath: row.avatarPath ?? row.linkedUser?.avatarPath ?? null,
      linked: row.linkedUserId !== null,
    }))
    const truncated = allNodes.length > maxNodes
    const selectedNodes = truncated
      ? [...allNodes]
          .sort((left, right) => {
            if (left.linked !== right.linked) {
              return left.linked ? -1 : 1
            }
            const byName = left.displayName.localeCompare(right.displayName, 'es', {
              sensitivity: 'base',
            })
            return byName !== 0 ? byName : left.personId.localeCompare(right.personId)
          })
          .slice(0, maxNodes)
      : allNodes
    const linkedPersonIds = selectedNodes.filter((node) => node.linked).map((node) => node.personId)
    const edges =
      linkedPersonIds.length < 2
        ? []
        : await this.prisma.$queryRaw<PersonsGraphEdge[]>(Prisma.sql`
            SELECT DISTINCT
              p1.id::text AS "fromPersonId",
              p2.id::text AS "toPersonId"
            FROM persons p1
            JOIN persons p2
              ON p2.account_id = p1.account_id
             AND p1.id < p2.id
            JOIN users u1
              ON u1.id = p1.linked_user_id
             AND u1.show_network = true
            JOIN users u2
              ON u2.id = p2.linked_user_id
             AND u2.show_network = true
             AND u1.id <> u2.id
            WHERE p1.account_id = ${accountId}::uuid
              AND p1.id = ANY(${linkedPersonIds}::uuid[])
              AND p2.id = ANY(${linkedPersonIds}::uuid[])
              AND EXISTS (
                SELECT 1
                FROM account_members am1
                JOIN persons pa ON pa.account_id = am1.account_id
                WHERE am1.user_id = u1.id
                  AND pa.linked_user_id = u2.id
              )
              AND EXISTS (
                SELECT 1
                FROM account_members am2
                JOIN persons pb ON pb.account_id = am2.account_id
                WHERE am2.user_id = u2.id
                  AND pb.linked_user_id = u1.id
              )
            ORDER BY "fromPersonId" ASC, "toPersonId" ASC
          `)
    return {
      status: 'ok',
      me: { displayName: meRow.displayName, avatarPath: meRow.avatarPath },
      nodes: selectedNodes,
      edges,
      truncated,
    }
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
          fullName: input.fullName ?? null,
          nickname: input.nickname ?? null,
          relationship: input.relationship,
          birthday: parseBirthday(input.birthday),
          lifeStatus: input.lifeStatus,
          phone: input.phone,
          email: input.email,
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
        select: { id: true, linkedUserId: true, avatarPath: true, fullName: true, nickname: true },
      })
      if (existing === null) {
        return { status: 'not_found' }
      }
      const nextFullName = input.fullName === undefined ? existing.fullName : input.fullName
      const nextNickname = input.nickname === undefined ? existing.nickname : input.nickname
      if (existing.linkedUserId === null && nextFullName === null && nextNickname === null) {
        return { status: 'name_required' }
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
        ...(input.fullName === undefined ? {} : { fullName: input.fullName }),
        ...(input.nickname === undefined ? {} : { nickname: input.nickname }),
        ...(input.relationship === undefined ? {} : { relationship: input.relationship }),
        ...(input.birthday === undefined ? {} : { birthday: parseBirthday(input.birthday) }),
        ...(input.lifeStatus === undefined ? {} : { lifeStatus: input.lifeStatus }),
        ...(input.phone === undefined ? {} : { phone: input.phone }),
        ...(input.email === undefined ? {} : { email: input.email }),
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
