import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const BACKEND_ROOT = path.resolve(__dirname, '..', '..')
const SCHEMA_PATH = path.join(BACKEND_ROOT, 'prisma', 'schema.prisma')
const MIGRATIONS_DIR = path.join(BACKEND_ROOT, 'prisma', 'migrations')

function extractMappedModelTables(schemaSource: string): string[] {
  const tables: string[] = []
  const modelPattern = /model\s+\w+\s*\{([\s\S]*?)\n\}/g
  for (const match of schemaSource.matchAll(modelPattern)) {
    const body = match[1] ?? ''
    const mapMatch = /@@map\(\s*"([^"]+)"\s*\)/.exec(body)
    if (mapMatch?.[1] !== undefined) {
      tables.push(mapMatch[1])
    }
  }
  return tables
}

function readAllMigrationSql(): { readonly name: string; readonly sql: string }[] {
  const entries = readdirSync(MIGRATIONS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .sort((a, b) => a.name.localeCompare(b.name))
  return entries.flatMap((entry) => {
    const filePath = path.join(MIGRATIONS_DIR, entry.name, 'migration.sql')
    try {
      return [{ name: entry.name, sql: readFileSync(filePath, 'utf8') }]
    } catch {
      return []
    }
  })
}

describe('Prisma migrations RLS invariants', () => {
  it('enables RLS on every mapped Prisma model table without adding policies or disabling RLS', () => {
    const schemaSource = readFileSync(SCHEMA_PATH, 'utf8')
    const modelTables = extractMappedModelTables(schemaSource)
    expect(modelTables.length).toBeGreaterThan(0)

    const migrations = readAllMigrationSql()
    expect(migrations.length).toBeGreaterThan(0)

    const rlsEnabledTables = new Set<string>()
    const enablePattern =
      /ALTER\s+TABLE\s+(?:"public"\.)?"([^"]+)"\s+ENABLE\s+ROW\s+LEVEL\s+SECURITY\s*;/gi

    for (const migration of migrations) {
      expect(
        migration.sql.startsWith('\uFEFF'),
        `UTF-8 BOM found in ${migration.name} (Postgres rejects \\uFEFF; save without BOM)`,
      ).toBe(false)
      expect(migration.sql, `CREATE POLICY found in ${migration.name}`).not.toMatch(
        /\bCREATE\s+POLICY\b/i,
      )
      expect(migration.sql, `DISABLE ROW LEVEL SECURITY found in ${migration.name}`).not.toMatch(
        /\bDISABLE\s+ROW\s+LEVEL\s+SECURITY\b/i,
      )
      for (const match of migration.sql.matchAll(enablePattern)) {
        const table = match[1]
        if (table !== undefined) {
          rlsEnabledTables.add(table)
        }
      }
    }

    const missingRls = modelTables.filter((table) => !rlsEnabledTables.has(table))
    expect(missingRls).toEqual([])
  })
})
