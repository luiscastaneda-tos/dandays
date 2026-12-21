import type { NextFunction, Request, Response } from 'express'
import { describe, expect, it, vi } from 'vitest'
import { PublicLinksController } from '../../modules/public-links/public-links.controller'
import { createPublicLinksRoutes } from '../../modules/public-links/public-links.routes'
import { publicMemoryHeadersGuard } from './public-headers'

describe('publicMemoryHeadersGuard and public route invariants', () => {
  it('sets Cache-Control, X-Robots-Tag, and Referrer-Policy headers', () => {
    const headers = new Map<string, string>()
    const req = Object.create(null) as Request
    const res = Object.assign(Object.create(null) as object, {
      setHeader: vi.fn((name: string, value: string) => {
        headers.set(name, value)
      }),
    }) as unknown as Response
    const next = vi.fn() as unknown as NextFunction

    publicMemoryHeadersGuard(req, res, next)

    expect(headers.get('Cache-Control')).toBe('no-store')
    expect(headers.get('X-Robots-Tag')).toBe('noindex, nofollow')
    expect(headers.get('Referrer-Policy')).toBe('no-referrer')
    expect(next).toHaveBeenCalledTimes(1)
  })

  it('attaches publicMemoryHeadersGuard to every /public/ route', () => {
    const controller = Object.create(PublicLinksController.prototype) as PublicLinksController
    const routes = createPublicLinksRoutes(controller)
    const publicRoutes = routes.filter((route) => route.path.startsWith('/public/'))
    expect(publicRoutes.length).toBeGreaterThan(0)
    for (const route of publicRoutes) {
      expect(route.requiresAuth).toBe(false)
      expect(route.guards).toContain(publicMemoryHeadersGuard)
    }
  })
})
