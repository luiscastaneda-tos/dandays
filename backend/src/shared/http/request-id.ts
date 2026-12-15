import { randomUUID } from 'node:crypto'
import type { RequestHandler } from 'express'

export const REQUEST_ID_HEADER = 'x-request-id'

const VALID_REQUEST_ID = /^[\w.:-]{1,128}$/

export const requestId: RequestHandler = (req, res, next) => {
  const incoming = req.get(REQUEST_ID_HEADER)
  const id = incoming !== undefined && VALID_REQUEST_ID.test(incoming) ? incoming : randomUUID()
  req.requestId = id
  res.setHeader(REQUEST_ID_HEADER, id)
  next()
}
