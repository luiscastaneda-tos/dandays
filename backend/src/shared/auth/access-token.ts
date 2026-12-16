import type { createRemoteJWKSet } from 'jose'
import { env } from '../../config/env'
import { AppError } from '../errors/app-error'
import type { AuthContext } from './auth-context'

const AUDIENCE = 'authenticated'
const BEARER_PREFIX = /^Bearer\s+(\S+)$/i

type Jose = typeof import('jose')

let esmOnlyJose: Promise<Jose> | undefined

function loadJose(): Promise<Jose> {
  esmOnlyJose ??= import('jose')
  return esmOnlyJose
}

let jwks: ReturnType<typeof createRemoteJWKSet> | undefined

function getJwks(jose: Jose): ReturnType<typeof createRemoteJWKSet> {
  jwks ??= jose.createRemoteJWKSet(new URL(`${env.SUPABASE_URL}/auth/v1/.well-known/jwks.json`))
  return jwks
}

export function extractBearerToken(header: string | undefined): string {
  if (header === undefined || header.trim() === '') {
    throw new AppError('UNAUTHORIZED', { reason: 'missing_token' })
  }
  const token = BEARER_PREFIX.exec(header.trim())?.[1]
  if (token === undefined) {
    throw new AppError('UNAUTHORIZED', { reason: 'malformed_header' })
  }
  return token
}

function isTokenRejection({ errors }: Jose, error: unknown): boolean {
  return (
    error instanceof errors.JWTClaimValidationFailed ||
    error instanceof errors.JWTInvalid ||
    error instanceof errors.JWSInvalid ||
    error instanceof errors.JWSSignatureVerificationFailed ||
    error instanceof errors.JWKSNoMatchingKey ||
    error instanceof errors.JOSEAlgNotAllowed ||
    error instanceof errors.JOSENotSupported
  )
}

export async function verifyAccessToken(token: string): Promise<AuthContext> {
  const jose = await loadJose()
  try {
    const { payload } = await jose.jwtVerify(token, getJwks(jose), {
      issuer: `${env.SUPABASE_URL}/auth/v1`,
      audience: AUDIENCE,
    })
    if (payload.sub === undefined || payload.sub === '') {
      throw new AppError('UNAUTHORIZED', { reason: 'invalid' })
    }
    return {
      userId: payload.sub,
      email: typeof payload.email === 'string' ? payload.email : null,
    }
  } catch (error: unknown) {
    if (error instanceof jose.errors.JWTExpired) {
      throw new AppError('UNAUTHORIZED', { reason: 'expired' })
    }
    if (isTokenRejection(jose, error)) {
      throw new AppError('UNAUTHORIZED', { reason: 'invalid' })
    }
    throw error
  }
}
