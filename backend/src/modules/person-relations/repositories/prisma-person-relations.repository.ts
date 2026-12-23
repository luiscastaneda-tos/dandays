import { Prisma, type PrismaClient } from '../../../generated/prisma/client'
import { isPersonRelationKind } from '../../../shared/persons/relation-catalog'
import type { PersonRelationsRepository } from '../person-relations.repository'
import type {
  CreatePersonRelationInput,
  CreatePersonRelationOutcome,
  ListPersonRelationsOutcome,
  StoredPersonRelation,
  StoredUpdatePersonRelationInput,
} from '../person-relations.types'

const UNIQUE_VIOLATION = 'P2002'
const RECORD_NOT_FOUND = 'P2025'

const RELATION_PERSON_SELECT = {
  id: true,
  fullName: true,
  nickname: true,
  avatarPath: true,
  linkedUserId: true,
  linkedUser: {
    select: {
      displayName: true,
      avatarPath: true,
    },
  },
} satisfies Prisma.PersonSelect

const PERSON_RELATION_SELECT = {
  id: true,
  accountId: true,
  personId: true,
  relatedPersonId: true,
  kind: true,
  relatedForm: true,
  personForm: true,
  person: { select: RELATION_PERSON_SELECT },
  relatedPerson: { select: RELATION_PERSON_SELECT },
} satisfies Prisma.PersonRelationSelect

type PersonRelationRow = Prisma.PersonRelationGetPayload<{ select: typeof PERSON_RELATION_SELECT }>

function isPrismaErrorCode(error: unknown, code: string): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === code
}

function mapRelation(row: PersonRelationRow): StoredPersonRelation {
  if (!isPersonRelationKind(row.kind)) {
    throw new Error(`Unknown person relation kind: ${row.kind}`)
  }
  return {
    id: row.id,
    accountId: row.accountId,
    personId: row.personId,
    relatedPersonId: row.relatedPersonId,
    kind: row.kind,
    relatedForm: row.relatedForm,
    personForm: row.personForm,
    person: row.person,
    relatedPerson: row.relatedPerson,
  }
}

async function findPairRelationId(
  client: Pick<PrismaClient, 'personRelation'> | Prisma.TransactionClient,
  accountId: string,
  personId: string,
  relatedPersonId: string,
): Promise<string | null> {
  const existing = await client.personRelation.findFirst({
    where: {
      accountId,
      OR: [
        { personId, relatedPersonId },
        { personId: relatedPersonId, relatedPersonId: personId },
      ],
    },
    select: { id: true },
  })
  return existing?.id ?? null
}

export class PrismaPersonRelationsRepository implements PersonRelationsRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async listForPerson(accountId: string, personId: string): Promise<ListPersonRelationsOutcome> {
    const [person, rows] = await Promise.all([
      this.prisma.person.findUnique({
        where: { id_accountId: { id: personId, accountId } },
        select: { id: true },
      }),
      this.prisma.personRelation.findMany({
        where: {
          accountId,
          OR: [{ personId }, { relatedPersonId: personId }],
        },
        select: PERSON_RELATION_SELECT,
      }),
    ])
    if (person === null) {
      return { status: 'person_not_found' }
    }
    return { status: 'ok', relations: rows.map(mapRelation) }
  }

  async create(
    accountId: string,
    personId: string,
    input: CreatePersonRelationInput,
  ): Promise<CreatePersonRelationOutcome> {
    try {
      return await this.prisma.$transaction(async (tx): Promise<CreatePersonRelationOutcome> => {
        const [person, relatedPerson] = await Promise.all([
          tx.person.findUnique({
            where: { id_accountId: { id: personId, accountId } },
            select: { id: true },
          }),
          tx.person.findUnique({
            where: { id_accountId: { id: input.relatedPersonId, accountId } },
            select: { id: true },
          }),
        ])
        if (person === null) {
          return { status: 'person_not_found' }
        }
        if (relatedPerson === null) {
          return { status: 'related_person_not_found' }
        }
        const existingId = await findPairRelationId(tx, accountId, personId, input.relatedPersonId)
        if (existingId !== null) {
          return { status: 'already_exists', relationId: existingId }
        }
        const created = await tx.personRelation.create({
          data: {
            accountId,
            personId,
            relatedPersonId: input.relatedPersonId,
            kind: input.kind,
            relatedForm: input.form,
            personForm: input.inverseForm,
          },
          select: PERSON_RELATION_SELECT,
        })
        return { status: 'created', relation: mapRelation(created) }
      })
    } catch (error: unknown) {
      if (!isPrismaErrorCode(error, UNIQUE_VIOLATION)) {
        throw error
      }
      const existingId = await findPairRelationId(
        this.prisma,
        accountId,
        personId,
        input.relatedPersonId,
      )
      if (existingId === null) {
        throw error
      }
      return { status: 'already_exists', relationId: existingId }
    }
  }

  async findByIdForPerson(
    accountId: string,
    personId: string,
    relationId: string,
  ): Promise<StoredPersonRelation | null> {
    const row = await this.prisma.personRelation.findFirst({
      where: {
        id: relationId,
        accountId,
        OR: [{ personId }, { relatedPersonId: personId }],
      },
      select: PERSON_RELATION_SELECT,
    })
    return row === null ? null : mapRelation(row)
  }

  async update(
    accountId: string,
    relationId: string,
    input: StoredUpdatePersonRelationInput,
  ): Promise<StoredPersonRelation | null> {
    try {
      const updated = await this.prisma.personRelation.update({
        where: { id: relationId, accountId },
        data: {
          ...(input.kind === undefined ? {} : { kind: input.kind }),
          ...(input.relatedForm === undefined ? {} : { relatedForm: input.relatedForm }),
          ...(input.personForm === undefined ? {} : { personForm: input.personForm }),
        },
        select: PERSON_RELATION_SELECT,
      })
      return mapRelation(updated)
    } catch (error: unknown) {
      if (isPrismaErrorCode(error, RECORD_NOT_FOUND)) {
        return null
      }
      throw error
    }
  }

  async remove(accountId: string, personId: string, relationId: string): Promise<boolean> {
    const result = await this.prisma.personRelation.deleteMany({
      where: {
        id: relationId,
        accountId,
        OR: [{ personId }, { relatedPersonId: personId }],
      },
    })
    return result.count > 0
  }
}
