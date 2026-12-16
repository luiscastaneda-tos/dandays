const MONTHS_LONG = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
] as const

const MONTHS_SHORT = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
] as const

const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/

function parseCalendarDate(value: string): { year: number; month: number; day: number } | null {
  const match = DATE_ONLY_PATTERN.exec(value)
  if (match === null) {
    return null
  }
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const probe = new Date(Date.UTC(year, month - 1, day))
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    return null
  }
  return { year, month, day }
}

export function formatBirthdayShort(value: string | null): string | null {
  if (value === null) {
    return null
  }
  const parsed = parseCalendarDate(value)
  if (parsed === null) {
    return null
  }
  const monthName = MONTHS_LONG[parsed.month - 1]
  return monthName === undefined ? null : `${String(parsed.day)} de ${monthName}`
}

export function formatBirthdayFull(value: string | null): string | null {
  if (value === null) {
    return null
  }
  const parsed = parseCalendarDate(value)
  if (parsed === null) {
    return null
  }
  const monthName = MONTHS_LONG[parsed.month - 1]
  return monthName === undefined
    ? null
    : `${String(parsed.day)} de ${monthName} de ${String(parsed.year)}`
}

export function formatCalendarDateShort(value: string | null): string | null {
  if (value === null) {
    return null
  }
  const parsed = parseCalendarDate(value)
  if (parsed === null) {
    return null
  }
  const monthName = MONTHS_SHORT[parsed.month - 1]
  return monthName === undefined
    ? null
    : `${String(parsed.day)} ${monthName} ${String(parsed.year)}`
}

export function formatAddedDate(isoDate: string): string {
  const date = new Date(isoDate)
  if (Number.isNaN(date.getTime())) {
    return ''
  }
  const day = date.getUTCDate()
  const monthName = MONTHS_SHORT[date.getUTCMonth()] ?? ''
  const year = date.getUTCFullYear()
  return `${String(day)} ${monthName} ${String(year)}`
}

export function formatLongDate(isoDate: string): string {
  const date = new Date(isoDate)
  if (Number.isNaN(date.getTime())) {
    return ''
  }
  const day = date.getUTCDate()
  const monthName = MONTHS_LONG[date.getUTCMonth()] ?? ''
  const year = date.getUTCFullYear()
  return `${String(day)} de ${monthName} de ${String(year)}`
}

export function formatMonthYear(
  dateOnly: string | null,
  fallbackIso: string,
): { key: string; label: string } {
  const parsed = dateOnly !== null ? parseCalendarDate(dateOnly) : null
  if (parsed !== null) {
    const monthName = MONTHS_LONG[parsed.month - 1] ?? ''
    const capitalized =
      monthName.length > 0 ? monthName.charAt(0).toUpperCase() + monthName.slice(1) : ''
    return {
      key: `${String(parsed.year)}-${String(parsed.month).padStart(2, '0')}`,
      label: `${capitalized} ${String(parsed.year)}`,
    }
  }
  const date = new Date(fallbackIso)
  if (Number.isNaN(date.getTime())) {
    return { key: 'unknown', label: '' }
  }
  const year = date.getUTCFullYear()
  const month = date.getUTCMonth() + 1
  const monthName = MONTHS_LONG[month - 1] ?? ''
  const capitalized =
    monthName.length > 0 ? monthName.charAt(0).toUpperCase() + monthName.slice(1) : ''
  return {
    key: `${String(year)}-${String(month).padStart(2, '0')}`,
    label: `${capitalized} ${String(year)}`,
  }
}

export function formatMemberSince(isoDate: string): string {
  const date = new Date(isoDate)
  if (Number.isNaN(date.getTime())) {
    return ''
  }
  const monthName = MONTHS_LONG[date.getUTCMonth()] ?? ''
  const year = date.getUTCFullYear()
  return monthName === '' ? '' : `${monthName} de ${String(year)}`
}

export type RecencyGroup = 'today' | 'this_week' | 'earlier'

function startOfLocalDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
}

export function recencyGroupOf(isoDate: string, now: Date = new Date()): RecencyGroup {
  const date = new Date(isoDate)
  if (Number.isNaN(date.getTime())) {
    return 'earlier'
  }
  const dayDiff = Math.floor((startOfLocalDay(now) - startOfLocalDay(date)) / 86_400_000)
  if (dayDiff <= 0) {
    return 'today'
  }
  if (dayDiff < 7) {
    return 'this_week'
  }
  return 'earlier'
}

export function formatRelativeTime(isoDate: string, now: Date = new Date()): string {
  const date = new Date(isoDate)
  if (Number.isNaN(date.getTime())) {
    return ''
  }
  const diffSeconds = Math.max(0, Math.floor((now.getTime() - date.getTime()) / 1000))
  if (diffSeconds < 60) {
    return 'Hace un momento'
  }
  const diffMinutes = Math.floor(diffSeconds / 60)
  if (diffMinutes < 60) {
    return `Hace ${String(diffMinutes)} min`
  }
  const diffHours = Math.floor(diffMinutes / 60)
  if (diffHours < 24) {
    return `Hace ${String(diffHours)} h`
  }
  const diffDays = Math.floor(diffHours / 24)
  if (diffDays === 1) {
    return 'Ayer'
  }
  if (diffDays < 7) {
    return `Hace ${String(diffDays)} días`
  }
  return formatAddedDate(isoDate)
}
