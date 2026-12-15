import type { Request } from 'express'
import { AppError } from '../errors/app-error'

export interface AuthContext {
  readonly userId: string
  readonly email: string | null
}

export function getAuth(req: Request): AuthContext {
  if (req.auth === undefined) {
    throw new AppError('UNAUTHORIZED', { reason: 'missing_token' })
  }
  return req.auth
}
