import { describe, expect, it } from 'vitest'
import {
  APP_TIME_ZONE,
  calendarTodayIn,
  dayPartOf,
  formatLongToday,
  resolveTimeZone,
} from '@/lib/today'

describe('today helpers', () => {
  it('validates IANA time zones and falls back to default when missing or invalid', () => {
    expect(resolveTimeZone(undefined)).toBe(APP_TIME_ZONE)
    expect(resolveTimeZone('')).toBe(APP_TIME_ZONE)
    expect(resolveTimeZone('Mars/Olympus')).toBe(APP_TIME_ZONE)
    expect(resolveTimeZone('Europe/Madrid')).toBe('Europe/Madrid')
  })
  it('reads the calendar day in the given time zone, not in UTC', () => {
    const lateNightInMexico = new Date('2026-12-16T03:30:00.000Z')
    expect(calendarTodayIn(lateNightInMexico, 'America/Mexico_City')).toEqual({
      isoDate: '2026-12-15',
      hour: 21,
    })
    expect(calendarTodayIn(lateNightInMexico, 'UTC')).toEqual({ isoDate: '2026-12-16', hour: 3 })
  })

  it('names the part of the day for the greeting', () => {
    expect(dayPartOf(4)).toBe('night')
    expect(dayPartOf(5)).toBe('morning')
    expect(dayPartOf(12)).toBe('afternoon')
    expect(dayPartOf(19)).toBe('night')
  })

  it('formats the long date in Spanish with a capital first letter', () => {
    expect(formatLongToday('2026-12-15')).toBe('Martes 15 de diciembre')
    expect(formatLongToday('2027-01-03')).toBe('Domingo 3 de enero')
  })
})
