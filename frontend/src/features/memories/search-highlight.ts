export type HighlightSegment = {
  readonly text: string
  readonly match: boolean
}

function normalizeChar(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

export function splitHighlightedSegments(text: string, query: string): readonly HighlightSegment[] {
  const needle = normalizeChar(query.trim())
  if (needle === '' || text === '') {
    return text === '' ? [] : [{ text, match: false }]
  }

  const normalizedChars: string[] = []
  const origStarts: number[] = []
  const origEnds: number[] = []
  let index = 0
  for (const ch of text) {
    const piece = normalizeChar(ch)
    for (const normCh of piece) {
      normalizedChars.push(normCh)
      origStarts.push(index)
      origEnds.push(index + ch.length)
    }
    index += ch.length
  }

  const normalized = normalizedChars.join('')
  const segments: HighlightSegment[] = []
  let searchFrom = 0
  let origCursor = 0

  while (searchFrom < normalized.length) {
    const pos = normalized.indexOf(needle, searchFrom)
    if (pos === -1) {
      break
    }
    const start = origStarts[pos]
    const end = origEnds[pos + needle.length - 1]
    if (start === undefined || end === undefined) {
      break
    }
    if (start > origCursor) {
      segments.push({ text: text.slice(origCursor, start), match: false })
    }
    segments.push({ text: text.slice(start, end), match: true })
    origCursor = end
    searchFrom = pos + needle.length
  }

  if (origCursor < text.length) {
    segments.push({ text: text.slice(origCursor), match: false })
  }

  return segments
}
