export const SIDEBAR_COOKIE_NAME = 'dandays_sidebar'

export type SidebarPreference = 'auto' | 'expanded' | 'collapsed'

export function parseSidebarPreference(value: string | undefined): SidebarPreference {
  if (value === 'collapsed' || value === 'expanded') {
    return value
  }
  return 'auto'
}

export function persistSidebarPreference(preference: 'expanded' | 'collapsed'): void {
  if (typeof document === 'undefined') {
    return
  }
  document.cookie = `${SIDEBAR_COOKIE_NAME}=${preference}; path=/; max-age=31536000; samesite=lax`
}
