import { Scalar } from '@scalar/express-api-reference'
import { Router } from 'express'
import { API_TITLE, type OpenApiDocument } from './openapi-document'

export function createApiDocsRouter(document: OpenApiDocument, basePath: string): Router {
  const router = Router()
  router.get('/openapi.json', (_req, res) => {
    res.json(document)
  })
  router.use('/docs', Scalar({ url: `${basePath}/openapi.json`, pageTitle: API_TITLE }))
  return router
}
