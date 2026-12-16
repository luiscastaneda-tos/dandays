export const APP_TIME_ZONE = 'America/Mexico_City'
export const TIMEZONE_COOKIE_NAME = 'dandays_tz'

export function resolveTimeZone(candidate: string | undefined): string {
  if (candidate === undefined || candidate.trim() === '') {
    return APP_TIME_ZONE
  }
  try {
    new Intl.DateTimeFormat('en-CA', { timeZone: candidate })
    return candidate
  } catch {
    return APP_TIME_ZONE
  }
}

const WEEKDAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'] as const

const MONTHS = [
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

export type AppToday = {
  isoDate: string
  hour: number
}

export type DayPart = 'morning' | 'afternoon' | 'night'

export function calendarTodayIn(now: Date, timeZone: string): AppToday {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now)
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '00'
  return {
    isoDate: `${read('year')}-${read('month')}-${read('day')}`,
    hour: Number(read('hour')),
  }
}

export function dayPartOf(hour: number): DayPart {
  if (hour >= 5 && hour < 12) {
    return 'morning'
  }
  if (hour >= 12 && hour < 19) {
    return 'afternoon'
  }
  return 'night'
}

export function formatLongToday(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number)
  const date = new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1))
  const weekday = WEEKDAYS[date.getUTCDay()] ?? ''
  const monthName = MONTHS[date.getUTCMonth()] ?? ''
  const label = `${weekday} ${String(date.getUTCDate())} de ${monthName}`
  return label.charAt(0).toUpperCase() + label.slice(1)
}
