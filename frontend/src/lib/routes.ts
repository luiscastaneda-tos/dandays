export type MemoriesSearchScopeParam = 'mios' | 'compartidos'

export const routes = {
  home: '/',
  landing: '/landing',
  persons: '/personas',
  personsWithTag: (tagId?: string) => {
    if (tagId === undefined || tagId === '') {
      return '/personas'
    }
    const params = new URLSearchParams({ tag: tagId })
    return `/personas?${params.toString()}`
  },
  personsNetwork: (tagId?: string, personId?: string) => {
    const params = new URLSearchParams({ vista: 'red' })
    if (tagId !== undefined && tagId !== '') {
      params.set('tag', tagId)
    }
    if (personId !== undefined && personId !== '') {
      params.set('persona', personId)
    }
    return `/personas?${params.toString()}`
  },
  personDetail: (personId: string) => `/personas/${personId}`,
  memories: '/recuerdos',
  memoriesSearch: (q: string, en?: MemoriesSearchScopeParam) => {
    const params = new URLSearchParams({ q })
    if (en !== undefined) {
      params.set('en', en)
    }
    return `/recuerdos?${params.toString()}`
  },
  sharedMemories: '/recuerdos/compartidos',
  sharedByOwner: (userId: string) => `/recuerdos/compartidos/${userId}`,
  folderDetail: (folderId: string) => `/recuerdos/ramas/${folderId}`,
  memoryDetail: (memoryId: string) => `/recuerdos/${memoryId}`,
  memoryPhotos: (memoryId: string) => `/recuerdos/${memoryId}/fotos`,
  notifications: '/avisos',
  accountProfile: '/cuenta/perfil',
  accountSecurity: '/cuenta/seguridad',
  accountPrivacy: '/cuenta/privacidad',
  accountBilling: '/cuenta/membresia',
  accountPlans: '/cuenta/membresia/planes',
  accountHelp: '/cuenta/ayuda',
  accountFeedback: '/cuenta/comentarios',
  login: '/entrar',
  loginWithNext: (next: string) => `/entrar?next=${encodeURIComponent(next)}`,
  signup: '/crear-cuenta',
  resetRequest: '/restaurar-contrasena',
  newPassword: '/nueva-contrasena',
  linkExpired: '/enlace-vencido',
  publicMemory: (token: string) => `/r/${token}`,
  onboarding: '/bienvenida',
  authConfirm: '/auth/confirm',
  authCallback: '/auth/callback',
  authSignOut: '/auth/signout',
} as const

export const guestOnlyRoutes: readonly string[] = [routes.login, routes.signup, routes.resetRequest]

export const publicRoutes: readonly string[] = [routes.linkExpired]

export const publicRoutePrefixes: readonly string[] = ['/auth/', '/r/']

const BLOCKED_REDIRECT_PATHS: readonly string[] = [
  routes.authSignOut,
  routes.linkExpired,
  ...guestOnlyRoutes,
]

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/
const LOCAL_ORIGIN = 'http://local'

export function toSafeRedirectPath(candidate: string | null, fallback: string = routes.home) {
  if (candidate === null || !candidate.startsWith('/') || candidate.startsWith('//')) {
    return fallback
  }
  if (candidate.includes('\\') || CONTROL_CHARS.test(candidate)) {
    return fallback
  }
  try {
    const resolved = new URL(candidate, LOCAL_ORIGIN)
    const isBlockedPrefix = publicRoutePrefixes.some((prefix) =>
      resolved.pathname.startsWith(prefix),
    )
    if (
      resolved.origin !== LOCAL_ORIGIN ||
      isBlockedPrefix ||
      BLOCKED_REDIRECT_PATHS.includes(resolved.pathname)
    ) {
      return fallback
    }
    return `${resolved.pathname}${resolved.search}${resolved.hash}`
  } catch {
    return fallback
  }
}

export function extractSafeNextPath(candidate: string | null): string | null {
  const safe = toSafeRedirectPath(candidate, '')
  if (safe === '' || safe === routes.home || safe === routes.newPassword) {
    return null
  }
  return safe
}
