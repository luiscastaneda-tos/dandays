import '../../../../scripts/placeholder-env'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { openApiDocument } from '../../../app'

const OPENAPI_PATH = path.resolve(__dirname, '..', '..', '..', '..', 'openapi.json')

describe('OpenAPI contract sync', () => {
  it('matches the checked-in backend/openapi.json document', () => {
    const committed: unknown = JSON.parse(readFileSync(OPENAPI_PATH, 'utf8'))
    const generated: unknown = JSON.parse(JSON.stringify(openApiDocument))
    expect(generated).toEqual(committed)
  })
})
