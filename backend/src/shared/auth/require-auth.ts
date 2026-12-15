import type { RequestHandler } from 'express'
import { extractBearerToken, verifyAccessToken } from './access-token'

export const requireAuth: RequestHandler = async (req, _res, next) => {
  const token = extractBearerToken(req.get('authorization'))
  req.auth = await verifyAccessToken(token)
  next()
}
