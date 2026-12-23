import { Prisma, type PrismaClient } from '../generated/prisma/client'

export interface StoredAutoCover {
  readonly mediaId: string
  readonly storageKey: string
  readonly isAuto: true
}

interface AutoCoverRow {
  readonly root_id: string
  readonly media_id: string
  readonly storage_key: string
}

export async function findFolderAutoCovers(
  db: PrismaClient | Prisma.TransactionClient,
  folderIds: readonly string[],
): Promise<ReadonlyMap<string, StoredAutoCover>> {
  if (folderIds.length === 0) {
    return new Map()
  }
  const rows = await db.$queryRaw<AutoCoverRow[]>`
    WITH RECURSIVE subtree AS (
      SELECT id AS root_id, id AS folder_id, 0 AS depth
      FROM folders
      WHERE id IN (${Prisma.join(folderIds.map((id) => Prisma.sql`${id}::uuid`))})
      UNION ALL
      SELECT s.root_id, f.id AS folder_id, s.depth + 1
      FROM folders f
      INNER JOIN subtree s ON f.parent_id = s.folder_id
      WHERE f.inherits_access = true AND s.depth < 20
    )
    SELECT DISTINCT ON (s.root_id)
      s.root_id,
      m.id AS media_id,
      m.storage_key
    FROM subtree s
    INNER JOIN memories mem ON mem.folder_id = s.folder_id
    INNER JOIN media m ON m.memory_id = mem.id
    WHERE m.kind = 'photo' AND m.status = 'ready' AND mem.view_mode = 'inherit'
    ORDER BY s.root_id, m.created_at DESC, m.id DESC
  `
  return new Map(
    rows.map((row) => [
      row.root_id,
      { mediaId: row.media_id, storageKey: row.storage_key, isAuto: true as const },
    ]),
  )
}
