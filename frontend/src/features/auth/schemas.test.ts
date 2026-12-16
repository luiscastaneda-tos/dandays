import { describe, expect, it } from 'vitest'
import { authCopy } from '@/features/auth/copy'
import {
  emailOnlySchema,
  loginSchema,
  newPasswordFormSchema,
  signupSchema,
} from '@/features/auth/schemas'
import { meetsPasswordRules, passwordRules } from '@/lib/password-rules'

describe('meetsPasswordRules and passwordRules', () => {
  it('fails all rules on empty string', () => {
    expect(meetsPasswordRules('')).toBe(false)
    expect(passwordRules.map((rule) => rule.test(''))).toEqual([false, false, false])
  })

  it('enforces 8 character minimum boundary', () => {
    expect(meetsPasswordRules('Abcdef1')).toBe(false)
    expect(meetsPasswordRules('Abcdef12')).toBe(true)
  })

  it('supports Unicode Spanish letters and enforces letters, digits and uppercase', () => {
    expect(meetsPasswordRules('Ábcdef12')).toBe(true)
    expect(meetsPasswordRules('ñandú12A')).toBe(true)
    expect(meetsPasswordRules('12345678')).toBe(false)
    expect(meetsPasswordRules('Abcdefgh')).toBe(false)
    expect(meetsPasswordRules('abcdef12')).toBe(false)
  })
})

describe('auth schemas', () => {
  it('normalizes email with trim and lowercase and rejects invalid emails', () => {
    expect(emailOnlySchema.parse({ email: '  Ana@Correo.COM  ' })).toEqual({
      email: 'ana@correo.com',
    })
    expect(emailOnlySchema.safeParse({ email: '' }).success).toBe(false)
    expect(emailOnlySchema.safeParse({ email: 'ana@' }).success).toBe(false)
    expect(emailOnlySchema.safeParse({ email: 'ana ruiz@correo.com' }).success).toBe(false)
    expect(emailOnlySchema.safeParse({}).success).toBe(false)
  })

  it('accepts short legacy passwords in loginSchema without trimming password spaces', () => {
    const parsed = loginSchema.parse({ email: 'ana@correo.com', password: '  123  ' })

    expect(parsed).toEqual({ email: 'ana@correo.com', password: '  123  ' })
    expect(loginSchema.safeParse({ email: 'ana@correo.com', password: '' }).success).toBe(false)
  })

  it('validates signupSchema name bounds, password max 72 chars and terms literal', () => {
    const valid = signupSchema.parse({
      name: '  Ana Ruiz  ',
      email: 'ANA@correo.com',
      password: `Abcdef1${'a'.repeat(65)}`,
      terms: 'on',
    })
    expect(valid.name).toBe('Ana Ruiz')
    expect(valid.email).toBe('ana@correo.com')

    expect(
      signupSchema.safeParse({
        name: '   ',
        email: 'ana@correo.com',
        password: 'Password1',
        terms: 'on',
      }).success,
    ).toBe(false)

    expect(
      signupSchema.safeParse({
        name: 'a'.repeat(80),
        email: 'ana@correo.com',
        password: 'Password1',
        terms: 'on',
      }).success,
    ).toBe(true)

    expect(
      signupSchema.safeParse({
        name: 'a'.repeat(81),
        email: 'ana@correo.com',
        password: 'Password1',
        terms: 'on',
      }).success,
    ).toBe(false)

    const tooLong = signupSchema.safeParse({
      name: 'Ana Ruiz',
      email: 'ana@correo.com',
      password: `Abcdef1${'a'.repeat(66)}`,
      terms: 'on',
    })
    expect(tooLong.success).toBe(false)
    if (!tooLong.success) {
      expect(tooLong.error.issues[0]?.message).toBe(authCopy.validation.passwordTooLong)
    }

    for (const terms of [undefined, '', 'true', 'off']) {
      expect(
        signupSchema.safeParse({
          name: 'Ana Ruiz',
          email: 'ana@correo.com',
          password: 'Password1',
          terms,
        }).success,
      ).toBe(false)
    }
  })

  it('assigns mismatch error to confirmation in newPasswordFormSchema', () => {
    const mismatch = newPasswordFormSchema.safeParse({
      password: 'Password1',
      confirmation: 'Password2',
    })
    expect(mismatch.success).toBe(false)
    if (!mismatch.success) {
      expect(mismatch.error.issues[0]?.path).toEqual(['confirmation'])
      expect(mismatch.error.issues[0]?.message).toBe(authCopy.validation.passwordMismatch)
    }

    const weakMatching = newPasswordFormSchema.safeParse({
      password: 'weak',
      confirmation: 'weak',
    })
    expect(weakMatching.success).toBe(false)
    if (!weakMatching.success) {
      expect(weakMatching.error.issues[0]?.path).toEqual(['password'])
    }
  })
})
