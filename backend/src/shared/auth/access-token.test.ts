import type { JWTVerifyGetKey } from 'jose'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppError } from '../errors/app-error'

const { SUPABASE_URL, jwksRef } = vi.hoisted(() => {
  const url = 'https://auth-test.supabase.co'
  Object.assign(process.env, {
    NODE_ENV: 'test',
    DATABASE_URL: 'postgresql://placeholder:placeholder@localhost:5432/placeholder',
    DIRECT_URL: 'postgresql://placeholder:placeholder@localhost:5432/placeholder',
    SUPABASE_URL: url,
    SUPABASE_SECRET_KEY: 'placeholder-secret-key',
    CORS_ORIGINS: 'http://localhost:3000',
    EMAIL_HASH_SECRET: 'placeholder-email-hash-secret-at-least-32-chars',
    RESEND_API_KEY: 're_placeholder_key',
  })
  const ref: { current: JWTVerifyGetKey } = {
    current: () => Promise.reject(new Error('JWKS resolver not initialized')),
  }
  return { SUPABASE_URL: url, jwksRef: ref }
})

vi.mock('jose', async (importOriginal) => {
  const actual = await importOriginal<typeof import('jose')>()
  return {
    ...actual,
    createRemoteJWKSet: (): JWTVerifyGetKey => (header, token) => jwksRef.current(header, token),
  }
})

import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose'
import { extractBearerToken, verifyAccessToken } from './access-token'

const ISSUER = `${SUPABASE_URL}/auth/v1`
const USER_ID = '6f1c2b8e-3d4a-4f5b-9c6d-7e8f9a0b1c2d'
const KID = 'test-key-1'

async function expectUnauthorized(
  run: () => unknown,
  reason: 'missing_token' | 'malformed_header' | 'expired' | 'invalid',
): Promise<void> {
  let caught: unknown
  try {
    await run()
  } catch (error: unknown) {
    caught = error
  }
  expect(caught).toBeInstanceOf(AppError)
  const appError = caught as AppError
  expect(appError.status).toBe(401)
  expect(appError.code).toBe('UNAUTHORIZED')
  expect(appError.message).toBe(new AppError('UNAUTHORIZED', { reason }).message)
}

describe('extractBearerToken', () => {
  it.each([undefined, '', '   '])('rejects missing header %s', async (header) => {
    await expectUnauthorized(() => extractBearerToken(header), 'missing_token')
  })

  it.each(['Basic xyz', 'Bearer', 'Bearer   ', 'Bearer a b', 'solo-token'])(
    'rejects malformed header %s',
    async (header) => {
      await expectUnauthorized(() => extractBearerToken(header), 'malformed_header')
    },
  )

  it.each(['Bearer tok.en.1', 'bearer tok.en.1', '  BEARER   tok.en.1  '])(
    'extracts token from %s',
    (header) => {
      expect(extractBearerToken(header)).toBe('tok.en.1')
    },
  )
})

describe('verifyAccessToken', () => {
  let privateKey: CryptoKey
  let otherPrivateKey: CryptoKey
  let localJwks: ReturnType<typeof createLocalJWKSet>

  beforeAll(async () => {
    const primary = await generateKeyPair('RS256')
    const secondary = await generateKeyPair('RS256')
    privateKey = primary.privateKey
    otherPrivateKey = secondary.privateKey
    const publicJwk = await exportJWK(primary.publicKey)
    localJwks = createLocalJWKSet({
      keys: [{ ...publicJwk, kid: KID, alg: 'RS256', use: 'sig' }],
    })
  })

  beforeEach(() => {
    jwksRef.current = localJwks
  })

  async function signToken(
    payload: Record<string, unknown>,
    options: {
      key?: CryptoKey
      kid?: string
      issuer?: string
      audience?: string
      expiresIn?: string | number
    } = {},
  ): Promise<string> {
    const jwt = new SignJWT(payload)
      .setProtectedHeader({ alg: 'RS256', kid: options.kid ?? KID })
      .setIssuer(options.issuer ?? ISSUER)
      .setAudience(options.audience ?? 'authenticated')
      .setExpirationTime(options.expiresIn ?? '5m')
    return jwt.sign(options.key ?? privateKey)
  }

  it('returns userId and email for a valid JWT', async () => {
    const token = await signToken({ sub: USER_ID, email: 'ana@correo.com' })

    expect(await verifyAccessToken(token)).toEqual({
      userId: USER_ID,
      email: 'ana@correo.com',
    })
  })

  it('returns null email when email claim is absent or not a string', async () => {
    const withoutEmail = await signToken({ sub: USER_ID })
    const nonStringEmail = await signToken({ sub: USER_ID, email: 123 })

    expect(await verifyAccessToken(withoutEmail)).toEqual({ userId: USER_ID, email: null })
    expect(await verifyAccessToken(nonStringEmail)).toEqual({ userId: USER_ID, email: null })
  })

  it('rejects a JWT without sub or with empty sub', async () => {
    const noSub = await signToken({ email: 'ana@correo.com' })
    const emptySub = await signToken({ sub: '', email: 'ana@correo.com' })

    await expectUnauthorized(() => verifyAccessToken(noSub), 'invalid')
    await expectUnauthorized(() => verifyAccessToken(emptySub), 'invalid')
  })

  it('rejects an expired JWT with expired reason', async () => {
    const expired = await signToken(
      { sub: USER_ID },
      { expiresIn: Math.floor(Date.now() / 1000) - 60 },
    )

    await expectUnauthorized(() => verifyAccessToken(expired), 'expired')
  })

  it('rejects tokens signed with another key, wrong issuer, wrong audience, unknown kid or malformed', async () => {
    const wrongKey = await signToken({ sub: USER_ID }, { key: otherPrivateKey })
    const wrongIssuer = await signToken(
      { sub: USER_ID },
      { issuer: 'https://other.supabase.co/auth/v1' },
    )
    const wrongAudience = await signToken({ sub: USER_ID }, { audience: 'anon' })
    const unknownKid = await signToken({ sub: USER_ID }, { kid: 'missing-key' })

    await expectUnauthorized(() => verifyAccessToken(wrongKey), 'invalid')
    await expectUnauthorized(() => verifyAccessToken(wrongIssuer), 'invalid')
    await expectUnauthorized(() => verifyAccessToken(wrongAudience), 'invalid')
    await expectUnauthorized(() => verifyAccessToken(unknownKid), 'invalid')
    await expectUnauthorized(() => verifyAccessToken('not-a-jwt'), 'invalid')
  })

  it('propagates infrastructure errors from JWKS without turning them into 401', async () => {
    const token = await signToken({ sub: USER_ID })
    const networkError = new Error('JWKS unreachable')
    jwksRef.current = () => Promise.reject(networkError)

    await expect(verifyAccessToken(token)).rejects.toBe(networkError)
  })
})
