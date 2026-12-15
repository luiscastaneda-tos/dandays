import {
  daysBetween,
  formatCalendarDate,
  nextAnniversary,
  parseCalendarDate,
} from '../../shared/format/calendar-date'

export const BIRTHDAYS_DEFAULT_DAYS = 30
export const BIRTHDAYS_MAX_DAYS = 366
export const BIRTHDAYS_DEFAULT_LIMIT = 5
export const BIRTHDAYS_MAX_LIMIT = 20

export interface UpcomingBirthday {
  readonly personId: string
  readonly nextBirthday: string
  readonly daysUntil: number
  readonly turnsAge: number
}

export function selectUpcomingBirthdays(input: {
  readonly persons: readonly { readonly id: string; readonly birthday: string }[]
  readonly today: string
  readonly days: number
  readonly limit: number
}): readonly UpcomingBirthday[] {
  const today = parseCalendarDate(input.today)
  return input.persons
    .map((person) => {
      const birth = parseCalendarDate(person.birthday)
      const next = nextAnniversary(birth, today)
      return {
        personId: person.id,
        nextBirthday: formatCalendarDate(next),
        daysUntil: daysBetween(today, next),
        turnsAge: next.year - birth.year,
      }
    })
    .filter((entry) => entry.daysUntil <= input.days && entry.turnsAge > 0)
    .sort((a, b) => a.daysUntil - b.daysUntil || a.personId.localeCompare(b.personId))
    .slice(0, input.limit)
}
