import { Router } from 'express'
import type { RequestHandler } from 'express'
import { API_TITLE, type OpenApiDocument } from './openapi-document'

export function createApiDocsRouter(document: OpenApiDocument, basePath: string): Router {
  const router = Router()
  router.get('/openapi.json', (_req, res) => {
    res.json(document)
  })
  let esmOnlyDocsHandler: Promise<RequestHandler> | undefined
  router.use('/docs', (req, res, next) => {
    const loading = (esmOnlyDocsHandler ??= import('@scalar/express-api-reference').then(
      ({ Scalar }) =>
        Scalar({ url: `${basePath}/openapi.json`, pageTitle: API_TITLE }) as RequestHandler,
    ))
    void loading.then((handler) => handler(req, res, next)).catch(next)
  })
  return router
}
