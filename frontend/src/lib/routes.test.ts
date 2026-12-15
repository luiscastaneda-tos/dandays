import { describe, expect, it } from 'vitest'
import { routes, toSafeRedirectPath } from '@/lib/routes'

describe('toSafeRedirectPath', () => {
  it('preserves valid internal paths with query and hash', () => {
    expect(toSafeRedirectPath('/')).toBe('/')
    expect(toSafeRedirectPath('/carpetas/123?tab=fotos#top')).toBe('/carpetas/123?tab=fotos#top')
  })

  it('normalizes traversal segments safely within the same origin', () => {
    expect(toSafeRedirectPath('/a/../b')).toBe('/b')
  })

  it.each([
    null,
    '',
    'carpetas',
    'https://evil.com',
    'http://local/x',
    'javascript:alert(1)',
    '//evil.com',
    '///evil.com',
    '/\\evil.com',
    '\\evil.com',
    '/\n',
    '/\r\n',
    '/\t/x',
    '/\u0000',
    ' /home',
    routes.authSignOut,
    `${routes.authSignOut}?next=/`,
  ])('falls back for unsafe candidate %j', (candidate) => {
    expect(toSafeRedirectPath(candidate)).toBe(routes.home)
    expect(toSafeRedirectPath(candidate, routes.newPassword)).toBe(routes.newPassword)
  })
})
