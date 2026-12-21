import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import openapiTS, { astToString } from 'openapi-typescript'
import { describe, expect, it } from 'vitest'

function normalizeNewlines(value: string): string {
  return value.replace(/\r\n/g, '\n').trim()
}

describe('schema.d.ts synchronization', () => {
  it('matches backend/openapi.json', async () => {
    const openapiPath = resolve(process.cwd(), '../backend/openapi.json')
    const schemaPath = resolve(process.cwd(), 'src/lib/api/schema.d.ts')
    const ast = await openapiTS(pathToFileURL(openapiPath))
    const generated = astToString(ast)
    const committed = readFileSync(schemaPath, 'utf8')
    const strippedCommitted = committed.replace(/^\/\*\*[\s\S]*?\*\/\s*/, '')
    expect(normalizeNewlines(strippedCommitted)).toBe(normalizeNewlines(generated))
  })
})
