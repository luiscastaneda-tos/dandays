import { describe, expect, it } from 'vitest'
import { usernameSchema } from './username'

describe('usernameSchema', () => {
  it.each(['ana', 'maria.lopez', 'juan_23', 'a.b.c', '___', 'x'.repeat(30)])(
    'accepts %s',
    (username) => {
      expect(usernameSchema.parse(username)).toBe(username)
    },
  )

  it('trims and lowercases before validating', () => {
    expect(usernameSchema.parse('  Maria.Lopez ')).toBe('maria.lopez')
  })

  it.each([
    ['too short', 'ab'],
    ['too long', 'x'.repeat(31)],
    ['empty after trimming', '   '],
    ['with a space inside', 'maria lopez'],
    ['with a hyphen', 'maria-lopez'],
    ['with an accent', 'maría'],
    ['with an at sign', '@maria'],
    ['starting with a period', '.maria'],
    ['ending with a period', 'maria.'],
    ['with two periods in a row', 'maria..lopez'],
  ])('rejects a username %s', (_case, username) => {
    expect(usernameSchema.safeParse(username).success).toBe(false)
  })
})
