import { Prisma, type PrismaClient } from '../../../generated/prisma/client'
import type { TagsRepository } from '../tags.repository'
import type { CreateTagResult, RenameTagResult, TagSummary } from '../tags.service'

const UNIQUE_VIOLATION = 'P2002'
const NOT_FOUND_ERROR = 'P2025'

function isPrismaCode(error: unknown, code: string): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === code
}

export class PrismaTagsRepository implements TagsRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async listByAccount(accountId: string): Promise<readonly TagSummary[]> {
    const rows = await this.prisma.tag.findMany({
      where: { accountId },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        _count: { select: { persons: true } },
      },
    })
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      personCount: row._count.persons,
    }))
  }

  async create(accountId: string, name: string): Promise<CreateTagResult> {
    try {
      const created = await this.prisma.tag.create({
        data: { accountId, name },
        select: { id: true, name: true },
      })
      return { status: 'created', tag: { id: created.id, name: created.name, personCount: 0 } }
    } catch (error) {
      if (isPrismaCode(error, UNIQUE_VIOLATION)) {
        return { status: 'duplicate' }
      }
      throw error
    }
  }

  async rename(accountId: string, tagId: string, name: string): Promise<RenameTagResult> {
    try {
      const updated = await this.prisma.tag.update({
        where: { id_accountId: { id: tagId, accountId } },
        data: { name },
        select: {
          id: true,
          name: true,
          _count: { select: { persons: true } },
        },
      })
      return {
        status: 'updated',
        tag: { id: updated.id, name: updated.name, personCount: updated._count.persons },
      }
    } catch (error) {
      if (isPrismaCode(error, NOT_FOUND_ERROR)) {
        return { status: 'not_found' }
      }
      if (isPrismaCode(error, UNIQUE_VIOLATION)) {
        return { status: 'duplicate' }
      }
      throw error
    }
  }

  async remove(accountId: string, tagId: string): Promise<boolean> {
    const result = await this.prisma.tag.deleteMany({
      where: { id: tagId, accountId },
    })
    return result.count > 0
  }
}
