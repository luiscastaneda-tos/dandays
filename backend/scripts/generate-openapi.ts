import './placeholder-env'
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { openApiDocument } from '../src/app'

const outputPath = path.resolve(__dirname, '..', 'openapi.json')

writeFileSync(outputPath, `${JSON.stringify(openApiDocument, null, 2)}\n`)

console.info(`OpenAPI document written to ${outputPath}`)
