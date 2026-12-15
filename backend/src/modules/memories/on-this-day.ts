import {
  anniversaryIn,
  closestAnniversary,
  parseCalendarDate,
  sameMonthDay,
} from '../../shared/format/calendar-date'

const ON_THIS_DAY_MAX_ITEMS = 12
const ON_THIS_DAY_WEEK_RADIUS_DAYS = 7

export type OnThisDayMatch = 'day' | 'week' | 'random' | 'none'
export type OnThisDayEmptyReason = 'no_memories' | 'only_this_year'

export interface DatedMemoryCandidate {
  readonly id: string
  readonly happenedAt: string
}

export interface OnThisDayPick {
  readonly id: string
  readonly yearsAgo: number
}

export interface OnThisDaySelection {
  readonly match: OnThisDayMatch
  readonly emptyReason: OnThisDayEmptyReason | null
  readonly picks: readonly OnThisDayPick[]
}

function newestFirst(a: DatedMemoryCandidate, b: DatedMemoryCandidate): number {
  if (a.happenedAt !== b.happenedAt) {
    return a.happenedAt < b.happenedAt ? 1 : -1
  }
  return a.id < b.id ? 1 : -1
}

export function selectOnThisDay(input: {
  readonly candidates: readonly DatedMemoryCandidate[]
  readonly today: string
  readonly excludeId?: string | undefined
  readonly random: () => number
}): OnThisDaySelection {
  const today = parseCalendarDate(input.today)

  if (input.candidates.length === 0) {
    return { match: 'none', emptyReason: 'no_memories', picks: [] }
  }
  const past = input.candidates.filter(
    (candidate) => parseCalendarDate(candidate.happenedAt).year < today.year,
  )
  if (past.length === 0) {
    return { match: 'none', emptyReason: 'only_this_year', picks: [] }
  }

  const sameDay = past
    .filter((candidate) => {
      const original = parseCalendarDate(candidate.happenedAt)
      return sameMonthDay(anniversaryIn(today.year, original), today)
    })
    .sort(newestFirst)
  if (sameDay.length > 0) {
    return {
      match: 'day',
      emptyReason: null,
      picks: sameDay.slice(0, ON_THIS_DAY_MAX_ITEMS).map((candidate) => ({
        id: candidate.id,
        yearsAgo: today.year - parseCalendarDate(candidate.happenedAt).year,
      })),
    }
  }

  const sameWeek = past
    .flatMap((candidate) => {
      const original = parseCalendarDate(candidate.happenedAt)
      const closest = closestAnniversary(original, today)
      if (closest === null || closest.distance > ON_THIS_DAY_WEEK_RADIUS_DAYS) {
        return []
      }
      return [{ candidate, distance: closest.distance, yearsAgo: closest.year - original.year }]
    })
    .sort((a, b) => a.distance - b.distance || newestFirst(a.candidate, b.candidate))
  if (sameWeek.length > 0) {
    return {
      match: 'week',
      emptyReason: null,
      picks: sameWeek.slice(0, ON_THIS_DAY_MAX_ITEMS).map((entry) => ({
        id: entry.candidate.id,
        yearsAgo: entry.yearsAgo,
      })),
    }
  }

  const pool = past.filter((candidate) => candidate.id !== input.excludeId)
  const source = pool.length > 0 ? pool : past
  const index = Math.min(source.length - 1, Math.floor(input.random() * source.length))
  const chosen = [...source].sort(newestFirst)[index]
  return {
    match: 'random',
    emptyReason: null,
    picks:
      chosen === undefined
        ? []
        : [{ id: chosen.id, yearsAgo: today.year - parseCalendarDate(chosen.happenedAt).year }],
  }
}
