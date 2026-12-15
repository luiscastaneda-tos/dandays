import type { NextFunction, Request, Response } from 'express'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppError } from '../errors/app-error'

const { extractBearerTokenMock, verifyAccessTokenMock } = vi.hoisted(() => ({
  extractBearerTokenMock: vi.fn<(header: string | undefined) => string>(),
  verifyAccessTokenMock: vi.fn(),
}))

vi.mock('./access-token', () => ({
  extractBearerToken: extractBearerTokenMock,
  verifyAccessToken: verifyAccessTokenMock,
}))

import { getAuth, type AuthContext } from './auth-context'
import { requireAuth } from './require-auth'

function createRequest(options: { authorization?: string; auth?: AuthContext } = {}): Request {
  return {
    auth: options.auth,
    get: (name: string) =>
      name.toLowerCase() === 'authorization' ? options.authorization : undefined,
  } as unknown as Request
}

function createResponse(): Response {
  return {} as unknown as Response
}

describe('requireAuth', () => {
  beforeEach(() => {
    extractBearerTokenMock.mockReset()
    verifyAccessTokenMock.mockReset()
  })

  it('attaches req.auth and calls next for a valid bearer token', async () => {
    const auth = { userId: 'user-1', email: 'ana@correo.com' }
    extractBearerTokenMock.mockReturnValue('tok.en.1')
    verifyAccessTokenMock.mockResolvedValue(auth)
    const req = createRequest({ authorization: 'Bearer tok.en.1' })
    const next = vi.fn()

    await requireAuth(req, createResponse(), next as NextFunction)

    expect(extractBearerTokenMock).toHaveBeenCalledWith('Bearer tok.en.1')
    expect(verifyAccessTokenMock).toHaveBeenCalledWith('tok.en.1')
    expect(req.auth).toEqual(auth)
    expect(next).toHaveBeenCalledTimes(1)
    expect(next).toHaveBeenCalledWith()
  })

  it('rejects and does not call next when authorization header is missing', async () => {
    const missingError = new AppError('UNAUTHORIZED', { reason: 'missing_token' })
    extractBearerTokenMock.mockImplementation(() => {
      throw missingError
    })
    const req = createRequest()
    const next = vi.fn()

    await expect(requireAuth(req, createResponse(), next as NextFunction)).rejects.toBe(
      missingError,
    )
    expect(req.auth).toBeUndefined()
    expect(next).not.toHaveBeenCalled()
  })

  it('rejects and does not call next when token verification fails', async () => {
    const invalidError = new AppError('UNAUTHORIZED', { reason: 'invalid' })
    extractBearerTokenMock.mockReturnValue('bad')
    verifyAccessTokenMock.mockRejectedValue(invalidError)
    const req = createRequest({ authorization: 'Bearer bad' })
    const next = vi.fn()

    await expect(requireAuth(req, createResponse(), next as NextFunction)).rejects.toBe(
      invalidError,
    )
    expect(req.auth).toBeUndefined()
    expect(next).not.toHaveBeenCalled()
  })
})

describe('getAuth', () => {
  it('returns req.auth when present', () => {
    const auth = { userId: 'user-1', email: 'ana@correo.com' }
    const req = createRequest({ auth })

    expect(getAuth(req)).toBe(auth)
  })

  it('throws UNAUTHORIZED when req.auth is missing', () => {
    const req = createRequest()

    expect(() => getAuth(req)).toThrow(AppError)
  })
})
