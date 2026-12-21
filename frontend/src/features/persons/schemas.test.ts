import { describe, expect, it } from 'vitest'
import {
  accountFilterToApiParam,
  accountFilterToQueryParam,
  createPersonInputSchema,
  parseAccountFilter,
  tagNameSchema,
} from '@/features/persons/schemas'

describe('persons schemas', () => {
  it('normalizes tag names to trimmed lowercase and enforces the 30-character backend limit', () => {
    expect(tagNameSchema.parse('  Familia  ')).toBe('familia')
    expect(tagNameSchema.safeParse('a'.repeat(30)).success).toBe(true)
    expect(tagNameSchema.safeParse('   ').success).toBe(false)
    expect(tagNameSchema.safeParse('a'.repeat(31)).success).toBe(false)
  })

  it('validates createPersonInputSchema optional fields and required nickname', () => {
    const valid = createPersonInputSchema.safeParse({
      nickname: '  Firulais  ',
      relationship: '  Mascota ',
      birthday: '2021-05-10',
      lifeStatus: 'alive',
      phone: ' +52 55 1234 5678 ',
      email: ' ana@correo.com ',
      avatarPath: null,
      tagIds: [],
    })
    expect(valid.success).toBe(true)
    if (valid.success) {
      expect(valid.data).toEqual({
        nickname: 'Firulais',
        relationship: 'Mascota',
        birthday: '2021-05-10',
        lifeStatus: 'alive',
        phone: '+52 55 1234 5678',
        email: 'ana@correo.com',
        avatarPath: null,
        tagIds: [],
      })
    }

    const emptyOptionals = createPersonInputSchema.safeParse({
      nickname: 'Lupita',
      relationship: '   ',
      birthday: '',
      lifeStatus: 'unknown',
      phone: '',
      email: '',
      avatarPath: null,
      tagIds: [],
    })
    expect(emptyOptionals.success).toBe(true)
    if (emptyOptionals.success) {
      expect(emptyOptionals.data.relationship).toBeNull()
      expect(emptyOptionals.data.birthday).toBeNull()
      expect(emptyOptionals.data.phone).toBeNull()
      expect(emptyOptionals.data.email).toBeNull()
    }

    const invalidContact = createPersonInputSchema.safeParse({
      nickname: 'Lupita',
      relationship: '',
      birthday: '',
      lifeStatus: 'unknown',
      phone: 'llámame',
      email: 'ana@',
      avatarPath: null,
      tagIds: [],
    })
    expect(invalidContact.success).toBe(false)

    expect(
      createPersonInputSchema.safeParse({
        nickname: '   ',
        relationship: '',
        birthday: '',
        lifeStatus: 'unknown',
        phone: '',
        email: '',
        avatarPath: null,
        tagIds: [],
      }).success,
    ).toBe(false)
  })

  it('maps account filter query params bidirectionally', () => {
    expect(parseAccountFilter('con-cuenta')).toBe('linked')
    expect(parseAccountFilter('sin-cuenta')).toBe('unlinked')
    expect(parseAccountFilter(undefined)).toBe('all')
    expect(accountFilterToQueryParam('linked')).toBe('con-cuenta')
    expect(accountFilterToQueryParam('unlinked')).toBe('sin-cuenta')
    expect(accountFilterToQueryParam('all')).toBeNull()
    expect(accountFilterToApiParam('linked')).toBe('true')
    expect(accountFilterToApiParam('unlinked')).toBe('false')
    expect(accountFilterToApiParam('all')).toBeUndefined()
  })
})
