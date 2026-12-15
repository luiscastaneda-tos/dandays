export function maskEmail(email: string | null | undefined): string | null {
  if (email === null || email === undefined) {
    return null
  }
  const trimmed = email.trim()
  const atIndex = trimmed.indexOf('@')
  if (atIndex <= 0 || atIndex === trimmed.length - 1) {
    return null
  }
  const local = trimmed.slice(0, atIndex)
  const domain = trimmed.slice(atIndex + 1)
  const visibleCount = local.length <= 2 ? 1 : 2
  return `${local.slice(0, visibleCount)}••••@${domain}`
}
