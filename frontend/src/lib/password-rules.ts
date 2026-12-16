import { z } from 'zod'

export const PASSWORD_MIN_LENGTH = 8
export const PASSWORD_MAX_LENGTH = 72

export type PasswordRuleId = 'length' | 'lettersAndNumbers' | 'uppercase'

const LETTER = /\p{L}/u
const DIGIT = /\d/
const UPPERCASE = /\p{Lu}/u

export const passwordRules: readonly { id: PasswordRuleId; test: (value: string) => boolean }[] = [
  { id: 'length', test: (value) => value.length >= PASSWORD_MIN_LENGTH },
  { id: 'lettersAndNumbers', test: (value) => LETTER.test(value) && DIGIT.test(value) },
  { id: 'uppercase', test: (value) => UPPERCASE.test(value) },
]

export function meetsPasswordRules(value: string): boolean {
  return passwordRules.every((rule) => rule.test(value))
}

export const passwordRulesCopy = {
  length: '8 caracteres o más',
  lettersAndNumbers: 'Letras y números',
  uppercase: 'Una mayúscula',
  met: 'Cumple:',
  pending: 'Falta:',
  match: 'Coinciden',
  rulesError: 'Tu contraseña necesita 8 caracteres o más, letras, números y una mayúscula.',
  tooLongError: 'Usa máximo 72 caracteres.',
  mismatchError: 'Las contraseñas no coinciden.',
} as const

export const newPasswordSchema = z
  .string({ error: passwordRulesCopy.rulesError })
  .max(PASSWORD_MAX_LENGTH, { error: passwordRulesCopy.tooLongError })
  .refine(meetsPasswordRules, { error: passwordRulesCopy.rulesError })
