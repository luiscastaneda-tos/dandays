import { describe, expect, it } from 'vitest'
import { maskEmail } from '@/lib/mask-email'

describe('maskEmail', () => {
  it('masks standard emails keeping the first two characters and domain', () => {
    expect(maskEmail('ana.ruiz@correo.com')).toBe('an••••@correo.com')
    expect(maskEmail('  ana@gmail.com ')).toBe('an••••@gmail.com')
  })

  it('keeps only the first character when local part has two or fewer characters', () => {
    expect(maskEmail('ab@x.com')).toBe('a••••@x.com')
    expect(maskEmail('a@x.com')).toBe('a••••@x.com')
  })

  it('returns null for missing or malformed addresses', () => {
    expect(maskEmail(null)).toBeNull()
    expect(maskEmail(undefined)).toBeNull()
    expect(maskEmail('')).toBeNull()
    expect(maskEmail('@dominio.com')).toBeNull()
    expect(maskEmail('sin-arroba')).toBeNull()
  })
})
