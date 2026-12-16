import { describe, expect, it } from 'vitest'
import {
  containsNormalized,
  extractDescriptionSnippet,
  matchMemoryCandidate,
  normalizeSearchText,
} from './search-matcher'

describe('search-matcher', () => {
  it('matches ignoring accents and letter case', () => {
    const needle = normalizeSearchText('MAMA')
    expect(containsNormalized('Los 60 de mamá en México', needle)).toBe(true)
    expect(containsNormalized('Viaje a Oaxaca', needle)).toBe(false)
  })

  it('respects match priority: title > place > person > description', () => {
    const needle = normalizeSearchText('abuela')

    expect(
      matchMemoryCandidate(
        {
          title: 'Navidad en casa de la abuela',
          place: 'Casa de la abuela',
          description: 'Con la abuela Tere',
          isMine: true,
          mentionNames: ['Abuela Tere'],
        },
        needle,
      ),
    ).toEqual({ matched: true, match: null })

    expect(
      matchMemoryCandidate(
        {
          title: 'Los 60 de mamá',
          place: 'Casa de la abuela, Toluca',
          description: 'Con la abuela Tere',
          isMine: true,
          mentionNames: ['Abuela Tere'],
        },
        needle,
      ),
    ).toEqual({ matched: true, match: { field: 'place', text: 'Casa de la abuela, Toluca' } })

    expect(
      matchMemoryCandidate(
        {
          title: 'Tamales del domingo',
          place: 'Toluca',
          description: 'Con la abuela Tere',
          isMine: true,
          mentionNames: ['Abuela Tere'],
        },
        needle,
      ),
    ).toEqual({ matched: true, match: { field: 'person', text: 'Abuela Tere' } })
  })

  it('never searches mentions on shared memories to protect owner privacy', () => {
    const needle = normalizeSearchText('abuela')
    const sharedResult = matchMemoryCandidate(
      {
        title: 'Tamales del domingo',
        place: 'Toluca',
        description: 'Comida en familia',
        isMine: false,
        mentionNames: ['Abuela Tere'],
      },
      needle,
    )
    expect(sharedResult).toEqual({ matched: false })
  })

  it('extracts a 120-char excerpt centered around a description match with ellipses', () => {
    const description =
      'Ese domingo por la mañana nos reunimos todos en el patio para desayunar chilaquiles, y después la abuela nos enseñó a jugar lotería con frijoles hasta que cayó la tarde y empezamos a cantar.'
    const snippet = extractDescriptionSnippet(description, normalizeSearchText('abuela'))
    expect(snippet).not.toBeNull()
    expect(snippet?.toLowerCase()).toContain('abuela')
    expect(snippet?.startsWith('…')).toBe(true)
    expect(snippet?.endsWith('…')).toBe(true)
    expect((snippet ?? '').length).toBeLessThanOrEqual(125)
  })
})
