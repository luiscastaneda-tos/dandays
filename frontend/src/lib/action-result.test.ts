import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { failure, fieldErrorOf, parseFormData, success } from '@/lib/action-result'
import { appCopy } from '@/lib/app-copy'

describe('parseFormData', () => {
  const schema = z.object({
    email: z.string().trim().toLowerCase().pipe(z.email('Correo inválido')),
    name: z.string().trim().min(1, 'Nombre requerido'),
  })

  it('returns parsed data with schema transforms applied', () => {
    const formData = new FormData()
    formData.set('email', '  Ana@Correo.COM ')
    formData.set('name', ' Ana Ruiz ')

    expect(parseFormData(formData, schema)).toEqual({
      ok: true,
      data: { email: 'ana@correo.com', name: 'Ana Ruiz' },
    })
  })

  it('returns validation failure with fieldErrors when invalid', () => {
    const formData = new FormData()
    formData.set('email', 'mal')
    formData.set('name', '   ')

    const parsed = parseFormData(formData, schema)
    expect(parsed.ok).toBe(false)
    if (!parsed.ok) {
      expect(parsed.result.error.message).toBe(appCopy.validation.checkFields)
      expect(parsed.result.error.fieldErrors).toEqual({
        email: ['Correo inválido'],
        name: ['Nombre requerido'],
      })
    }
  })
})

describe('fieldErrorOf', () => {
  it('returns undefined when state is null, ok, missing fieldErrors or missing field', () => {
    expect(fieldErrorOf(null, 'email')).toBeUndefined()
    expect(fieldErrorOf(success({ ok: true }), 'email')).toBeUndefined()
    expect(fieldErrorOf(failure('Error general'), 'email')).toBeUndefined()
    expect(fieldErrorOf(failure('Error', { name: ['Falta'] }), 'email')).toBeUndefined()
  })

  it('returns only the first error message for a field', () => {
    const state = failure('Error', { email: ['Primero', 'Segundo'] })

    expect(fieldErrorOf(state, 'email')).toBe('Primero')
  })
})
