export const routes = {
  home: '/',
  persons: '/personas',
  personDetail: (personId: string) => `/personas/${personId}`,
  memories: '/recuerdos',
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
  accountHelp: '/cuenta/ayuda',
  accountFeedback: '/cuenta/comentarios',
  login: '/entrar',
  signup: '/crear-cuenta',
  resetRequest: '/restaurar-contrasena',
  newPassword: '/nueva-contrasena',
  linkExpired: '/enlace-vencido',
  onboarding: '/bienvenida',
  authConfirm: '/auth/confirm',
  authCallback: '/auth/callback',
  authSignOut: '/auth/signout',
} as const

export const guestOnlyRoutes: readonly string[] = [routes.login, routes.signup, routes.resetRequest]

export const publicRoutes: readonly string[] = [routes.linkExpired]

export const publicRoutePrefixes: readonly string[] = ['/auth/']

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
    if (resolved.origin !== LOCAL_ORIGIN || resolved.pathname === routes.authSignOut) {
      return fallback
    }
    return `${resolved.pathname}${resolved.search}${resolved.hash}`
  } catch {
    return fallback
  }
}
