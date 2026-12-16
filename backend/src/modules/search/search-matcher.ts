import { SEARCH_SNIPPET_MAX_LENGTH, type SearchMatch } from './search.types'

export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

export function containsNormalized(haystack: string, normalizedNeedle: string): boolean {
  if (normalizedNeedle === '') {
    return false
  }
  return normalizeSearchText(haystack).includes(normalizedNeedle)
}

function findNormalizedRange(
  text: string,
  normalizedNeedle: string,
): { readonly start: number; readonly end: number } | null {
  if (normalizedNeedle === '') {
    return null
  }
  const normalizedChars: string[] = []
  const origStarts: number[] = []
  const origEnds: number[] = []
  let index = 0
  for (const ch of text) {
    const piece = normalizeSearchText(ch)
    for (const normCh of piece) {
      normalizedChars.push(normCh)
      origStarts.push(index)
      origEnds.push(index + ch.length)
    }
    index += ch.length
  }
  const normalized = normalizedChars.join('')
  const matchPos = normalized.indexOf(normalizedNeedle)
  if (matchPos === -1) {
    return null
  }
  const start = origStarts[matchPos]
  const end = origEnds[matchPos + normalizedNeedle.length - 1]
  if (start === undefined || end === undefined) {
    return null
  }
  return { start, end }
}

export function extractDescriptionSnippet(
  description: string,
  normalizedNeedle: string,
): string | null {
  const cleaned = description.trim().replace(/\s+/g, ' ')
  if (cleaned === '') {
    return null
  }
  const range = findNormalizedRange(cleaned, normalizedNeedle)
  if (range === null) {
    return null
  }
  if (cleaned.length <= SEARCH_SNIPPET_MAX_LENGTH) {
    return cleaned
  }
  const matchLen = range.end - range.start
  const remaining = Math.max(0, SEARCH_SNIPPET_MAX_LENGTH - matchLen)
  const before = Math.floor(remaining / 2)
  let windowStart = Math.max(0, range.start - before)
  let windowEnd = Math.min(cleaned.length, windowStart + SEARCH_SNIPPET_MAX_LENGTH)
  if (windowEnd - windowStart < SEARCH_SNIPPET_MAX_LENGTH) {
    windowStart = Math.max(0, windowEnd - SEARCH_SNIPPET_MAX_LENGTH)
  }
  if (windowStart > 0) {
    const nextSpace = cleaned.indexOf(' ', windowStart)
    if (nextSpace !== -1 && nextSpace < range.start) {
      windowStart = nextSpace + 1
    }
  }
  if (windowEnd < cleaned.length) {
    const prevSpace = cleaned.lastIndexOf(' ', windowEnd)
    if (prevSpace > range.end) {
      windowEnd = prevSpace
    }
  }
  const slice = cleaned.slice(windowStart, windowEnd).trim()
  const prefix = windowStart > 0 ? '…' : ''
  const suffix = windowEnd < cleaned.length ? '…' : ''
  return `${prefix}${slice}${suffix}`
}

export interface SearchMemoryTextCandidate {
  readonly title: string
  readonly place: string | null
  readonly description: string | null
  readonly isMine: boolean
  readonly mentionNames: readonly string[]
}

export type MemoryMatchOutcome =
  { readonly matched: false } | { readonly matched: true; readonly match: SearchMatch | null }

export function matchMemoryCandidate(
  candidate: SearchMemoryTextCandidate,
  normalizedNeedle: string,
): MemoryMatchOutcome {
  if (containsNormalized(candidate.title, normalizedNeedle)) {
    return { matched: true, match: null }
  }
  if (candidate.place !== null && containsNormalized(candidate.place, normalizedNeedle)) {
    return { matched: true, match: { field: 'place', text: candidate.place } }
  }
  if (candidate.isMine) {
    const matchedMention = candidate.mentionNames.find((name) =>
      containsNormalized(name, normalizedNeedle),
    )
    if (matchedMention !== undefined) {
      return { matched: true, match: { field: 'person', text: matchedMention } }
    }
  }
  if (candidate.description !== null) {
    const snippet = extractDescriptionSnippet(candidate.description, normalizedNeedle)
    if (snippet !== null) {
      return { matched: true, match: { field: 'description', text: snippet } }
    }
  }
  return { matched: false }
}
