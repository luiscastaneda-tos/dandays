import { describe, expect, it } from 'vitest'
import { createEmailHasher, normalizeEmail } from './email-hash'

const SECRET = 'a-test-secret-with-more-than-thirty-two-chars'

describe('email-hash', () => {
  it('normalizes whitespace and casing before hashing', () => {
    expect(normalizeEmail('  Ana@Correo.COM \n')).toBe('ana@correo.com')
    const hasher = createEmailHasher(SECRET)
    expect(hasher.hash('  ANA@CORREO.COM ')).toBe(hasher.hash('ana@correo.com'))
  })

  it('produces different hashes for different secrets', () => {
    const first = createEmailHasher(SECRET)
    const second = createEmailHasher('another-secret-with-more-than-thirty-two-chars')
    expect(first.hash('ana@correo.com')).not.toBe(second.hash('ana@correo.com'))
  })
})
