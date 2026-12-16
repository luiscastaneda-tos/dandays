import { describe, expect, it } from 'vitest'
import { extractSafeNextPath, routes, toSafeRedirectPath } from '@/lib/routes'

describe('toSafeRedirectPath', () => {
  it('preserves valid internal paths with query and hash', () => {
    expect(toSafeRedirectPath('/')).toBe('/')
    expect(toSafeRedirectPath('/recuerdos/123?foto=abc#top')).toBe('/recuerdos/123?foto=abc#top')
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
    `${routes.authCallback}?code=123`,
    `${routes.authConfirm}?token_hash=abc`,
    routes.login,
    routes.signup,
    routes.resetRequest,
    routes.linkExpired,
  ])('falls back for unsafe candidate %j', (candidate) => {
    expect(toSafeRedirectPath(candidate)).toBe(routes.home)
    expect(toSafeRedirectPath(candidate, routes.newPassword)).toBe(routes.newPassword)
  })
})

describe('extractSafeNextPath', () => {
  it('returns null for home, auth handlers, newPassword or unsafe paths and preserves deep links', () => {
    expect(extractSafeNextPath(null)).toBeNull()
    expect(extractSafeNextPath('/')).toBeNull()
    expect(extractSafeNextPath('https://evil.com')).toBeNull()
    expect(extractSafeNextPath(routes.login)).toBeNull()
    expect(extractSafeNextPath(routes.newPassword)).toBeNull()
    expect(extractSafeNextPath(`${routes.authCallback}?code=123`)).toBeNull()
    expect(extractSafeNextPath(`${routes.authConfirm}?token_hash=abc`)).toBeNull()
    expect(extractSafeNextPath('/recuerdos/abc?foto=1')).toBe('/recuerdos/abc?foto=1')
  })
})

describe('routes.personsWithTag', () => {
  it('builds /personas with optional tag query', () => {
    expect(routes.personsWithTag()).toBe('/personas')
    expect(routes.personsWithTag('')).toBe('/personas')
    expect(routes.personsWithTag('tag-1')).toBe('/personas?tag=tag-1')
  })
})
