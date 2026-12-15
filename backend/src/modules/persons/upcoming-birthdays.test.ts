import { describe, expect, it } from 'vitest'
import { selectUpcomingBirthdays } from './upcoming-birthdays'

describe('selectUpcomingBirthdays', () => {
  it('lists birthdays in the next days, soonest first, with the age they turn', () => {
    const result = selectUpcomingBirthdays({
      persons: [
        { id: 'lupita', birthday: '2000-01-03' },
        { id: 'mama', birthday: '1965-12-16' },
        { id: 'diego', birthday: '1992-12-28' },
        { id: 'far', birthday: '1990-03-10' },
        { id: 'past', birthday: '1990-12-01' },
      ],
      today: '2026-12-15',
      days: 30,
      limit: 5,
    })
    expect(result).toEqual([
      { personId: 'mama', nextBirthday: '2026-12-16', daysUntil: 1, turnsAge: 61 },
      { personId: 'diego', nextBirthday: '2026-12-28', daysUntil: 13, turnsAge: 34 },
      { personId: 'lupita', nextBirthday: '2027-01-03', daysUntil: 19, turnsAge: 27 },
    ])
  })

  it('includes birthdays happening today', () => {
    const result = selectUpcomingBirthdays({
      persons: [{ id: 'hoy', birthday: '1990-12-15' }],
      today: '2026-12-15',
      days: 30,
      limit: 5,
    })
    expect(result).toEqual([
      { personId: 'hoy', nextBirthday: '2026-12-15', daysUntil: 0, turnsAge: 36 },
    ])
  })

  it('celebrates leap day birthdays on February 28 in common years', () => {
    const result = selectUpcomingBirthdays({
      persons: [{ id: 'leap', birthday: '2000-02-29' }],
      today: '2027-02-20',
      days: 30,
      limit: 5,
    })
    expect(result).toEqual([
      { personId: 'leap', nextBirthday: '2027-02-28', daysUntil: 8, turnsAge: 27 },
    ])
  })

  it('skips birthdays set in the future and respects the limit', () => {
    const result = selectUpcomingBirthdays({
      persons: [
        { id: 'a', birthday: '1990-12-16' },
        { id: 'b', birthday: '1990-12-17' },
        { id: 'unborn', birthday: '2026-12-20' },
      ],
      today: '2026-12-15',
      days: 30,
      limit: 1,
    })
    expect(result.map((entry) => entry.personId)).toEqual(['a'])
  })
})
