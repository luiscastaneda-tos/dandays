import { describe, expect, it } from 'vitest'
import { formatAddedDate, formatBirthdayFull, formatBirthdayShort } from '@/lib/format-date'

describe('format-date helpers', () => {
  it('formats calendar birthdays without timezone shift', () => {
    expect(formatBirthdayShort('1998-04-18')).toBe('18 de abril')
    expect(formatBirthdayFull('1998-04-18')).toBe('18 de abril de 1998')
    expect(formatBirthdayShort('2000-02-02')).toBe('2 de febrero')
    expect(formatBirthdayShort(null)).toBeNull()
    expect(formatBirthdayFull('2025-02-31')).toBeNull()
    expect(formatBirthdayFull('invalida')).toBeNull()
  })

  it('formats ISO creation dates concisely in Spanish', () => {
    expect(formatAddedDate('2026-01-12T15:30:00.000Z')).toBe('12 ene 2026')
    expect(formatAddedDate('not-a-date')).toBe('')
  })
})
