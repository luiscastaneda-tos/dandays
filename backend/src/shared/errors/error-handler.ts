import type { ErrorRequestHandler, Request, RequestHandler, Response } from 'express'
import { logger, serializeError } from '../logger/logger'
import { AppError } from './app-error'

function bodyParserErrorType(error: unknown): string | undefined {
  if (typeof error === 'object' && error !== null && 'type' in error) {
    return typeof error.type === 'string' ? error.type : undefined
  }
  return undefined
}

function toAppError(error: unknown): AppError | undefined {
  if (error instanceof AppError) {
    return error
  }
  switch (bodyParserErrorType(error)) {
    case 'entity.parse.failed':
      return new AppError('INVALID_JSON')
    case 'entity.too.large':
      return new AppError('PAYLOAD_TOO_LARGE')
    case 'encoding.unsupported':
    case 'charset.unsupported':
      return new AppError('UNSUPPORTED_ENCODING')
    case undefined:
      return undefined
    default:
      return undefined
  }
}

function sendError(req: Request, res: Response, appError: AppError): void {
  res.status(appError.status).json({
    error: {
      code: appError.code,
      message: appError.message,
      ...(appError.details === undefined ? {} : { details: appError.details }),
      requestId: req.requestId,
    },
  })
}

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(new AppError('ROUTE_NOT_FOUND', { method: req.method, path: req.path }))
}

export const errorHandler: ErrorRequestHandler = (error: unknown, req, res, next) => {
  if (res.headersSent) {
    next(error)
    return
  }
  const logContext = { requestId: req.requestId, method: req.method, path: req.originalUrl }
  const appError = toAppError(error)

  if (appError === undefined) {
    logger.error('Unhandled error', { ...logContext, error: serializeError(error) })
    sendError(req, res, new AppError('INTERNAL_ERROR'))
    return
  }

  const appErrorContext = { ...logContext, status: appError.status, code: appError.code }
  if (appError.status >= 500) {
    logger.error(appError.message, { ...appErrorContext, error: serializeError(appError) })
  } else {
    logger.warn(appError.message, appErrorContext)
  }
  sendError(req, res, appError)
}
