const DAY_MS = 86_400_000

export interface CalendarDate {
  readonly year: number
  readonly month: number
  readonly day: number
}

export function parseCalendarDate(value: string): CalendarDate {
  const [year, month, day] = value.split('-').map(Number)
  return { year: year ?? 0, month: month ?? 1, day: day ?? 1 }
}

export function formatCalendarDate(date: CalendarDate): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${String(date.year).padStart(4, '0')}-${pad(date.month)}-${pad(date.day)}`
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
}

export function anniversaryIn(year: number, original: CalendarDate): CalendarDate {
  if (original.month === 2 && original.day === 29 && !isLeapYear(year)) {
    return { year, month: 2, day: 28 }
  }
  return { year, month: original.month, day: original.day }
}

export function daysBetween(from: CalendarDate, to: CalendarDate): number {
  const fromMs = Date.UTC(from.year, from.month - 1, from.day)
  const toMs = Date.UTC(to.year, to.month - 1, to.day)
  return Math.round((toMs - fromMs) / DAY_MS)
}

export function sameMonthDay(a: CalendarDate, b: CalendarDate): boolean {
  return a.month === b.month && a.day === b.day
}

export interface ClosestAnniversary {
  readonly year: number
  readonly distance: number
}

export function closestAnniversary(
  original: CalendarDate,
  today: CalendarDate,
): ClosestAnniversary | null {
  let best: ClosestAnniversary | null = null
  for (const year of [today.year - 1, today.year, today.year + 1]) {
    if (year <= original.year) {
      continue
    }
    const distance = Math.abs(daysBetween(today, anniversaryIn(year, original)))
    if (best === null || distance < best.distance) {
      best = { year, distance }
    }
  }
  return best
}

export function nextAnniversary(original: CalendarDate, today: CalendarDate): CalendarDate {
  const thisYear = anniversaryIn(today.year, original)
  return daysBetween(today, thisYear) >= 0 ? thisYear : anniversaryIn(today.year + 1, original)
}
