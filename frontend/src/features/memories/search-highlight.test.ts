import { describe, expect, it } from 'vitest'
import { splitHighlightedSegments } from '@/features/memories/search-highlight'

describe('splitHighlightedSegments', () => {
  it('highlights matches ignoring accents and letter case while preserving original characters', () => {
    expect(splitHighlightedSegments('Los 60 de mamá en México', 'MAMA')).toEqual([
      { text: 'Los 60 de ', match: false },
      { text: 'mamá', match: true },
      { text: ' en México', match: false },
    ])
  })

  it('highlights multiple occurrences and returns plain text when nothing matches', () => {
    expect(splitHighlightedSegments('Casa de la abuela y la Abuela Tere', 'abuela')).toEqual([
      { text: 'Casa de la ', match: false },
      { text: 'abuela', match: true },
      { text: ' y la ', match: false },
      { text: 'Abuela', match: true },
      { text: ' Tere', match: false },
    ])

    expect(splitHighlightedSegments('Viaje a Oaxaca', 'abuela')).toEqual([
      { text: 'Viaje a Oaxaca', match: false },
    ])
  })
})
