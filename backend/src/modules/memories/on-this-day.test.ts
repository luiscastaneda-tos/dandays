import { describe, expect, it } from 'vitest'
import { selectOnThisDay } from './on-this-day'

const TODAY = '2026-12-15'
const firstSlot = () => 0

describe('selectOnThisDay', () => {
  it('reports no memories when there are no dated memories', () => {
    expect(selectOnThisDay({ candidates: [], today: TODAY, random: firstSlot })).toEqual({
      match: 'none',
      emptyReason: 'no_memories',
      picks: [],
    })
  })

  it('reports only this year when every memory happened this year', () => {
    const result = selectOnThisDay({
      candidates: [{ id: 'a', happenedAt: '2026-12-15' }],
      today: TODAY,
      random: firstSlot,
    })
    expect(result).toEqual({ match: 'none', emptyReason: 'only_this_year', picks: [] })
  })

  it('returns memories from the same day in earlier years, newest first', () => {
    const result = selectOnThisDay({
      candidates: [
        { id: 'old', happenedAt: '2022-12-15' },
        { id: 'recent', happenedAt: '2025-12-15' },
        { id: 'this-year', happenedAt: '2026-12-15' },
        { id: 'near', happenedAt: '2025-12-14' },
      ],
      today: TODAY,
      random: firstSlot,
    })
    expect(result).toEqual({
      match: 'day',
      emptyReason: null,
      picks: [
        { id: 'recent', yearsAgo: 1 },
        { id: 'old', yearsAgo: 4 },
      ],
    })
  })

  it('falls back to the same week, closest first, crossing the new year', () => {
    const result = selectOnThisDay({
      candidates: [
        { id: 'far', happenedAt: '2024-11-01' },
        { id: 'five-days', happenedAt: '2024-12-20' },
        { id: 'two-days', happenedAt: '2023-12-13' },
      ],
      today: TODAY,
      random: firstSlot,
    })
    expect(result.match).toBe('week')
    expect(result.picks).toEqual([
      { id: 'two-days', yearsAgo: 3 },
      { id: 'five-days', yearsAgo: 2 },
    ])

    const newYear = selectOnThisDay({
      candidates: [{ id: 'eve', happenedAt: '2024-12-29' }],
      today: '2027-01-03',
      random: firstSlot,
    })
    expect(newYear).toEqual({
      match: 'week',
      emptyReason: null,
      picks: [{ id: 'eve', yearsAgo: 2 }],
    })

    const daysOldAcrossNewYear = selectOnThisDay({
      candidates: [{ id: 'three-days-ago', happenedAt: '2025-12-30' }],
      today: '2026-01-02',
      random: firstSlot,
    })
    expect(daysOldAcrossNewYear.match).toBe('random')
  })

  it('shows a leap day memory on February 28 in common years', () => {
    const result = selectOnThisDay({
      candidates: [{ id: 'leap', happenedAt: '2024-02-29' }],
      today: '2027-02-28',
      random: firstSlot,
    })
    expect(result.match).toBe('day')
  })

  it('picks a random earlier memory and skips the excluded one', () => {
    const candidates = [
      { id: 'a', happenedAt: '2020-03-01' },
      { id: 'b', happenedAt: '2021-06-01' },
    ]
    const result = selectOnThisDay({ candidates, today: TODAY, excludeId: 'b', random: firstSlot })
    expect(result).toEqual({
      match: 'random',
      emptyReason: null,
      picks: [{ id: 'a', yearsAgo: 6 }],
    })

    const onlyOne = selectOnThisDay({
      candidates: [{ id: 'a', happenedAt: '2020-03-01' }],
      today: TODAY,
      excludeId: 'a',
      random: () => 0.99,
    })
    expect(onlyOne.picks).toEqual([{ id: 'a', yearsAgo: 6 }])
  })
})
