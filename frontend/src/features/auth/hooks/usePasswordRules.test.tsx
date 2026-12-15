import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { authCopy } from '@/features/auth/copy'
import { usePasswordRules } from '@/features/auth/hooks/usePasswordRules'

describe('usePasswordRules', () => {
  it('starts empty with all rules unmet and localized labels', () => {
    const { result } = renderHook(() => usePasswordRules())

    expect(result.current.password).toBe('')
    expect(result.current.rules).toEqual([
      { id: 'length', label: authCopy.passwordRules.length, met: false },
      { id: 'lettersAndNumbers', label: authCopy.passwordRules.lettersAndNumbers, met: false },
      { id: 'uppercase', label: authCopy.passwordRules.uppercase, met: false },
    ])
  })

  it('updates each rule independently as password changes', () => {
    const { result } = renderHook(() => usePasswordRules())

    act(() => {
      result.current.setPassword('abcdef12')
    })
    expect(result.current.rules.map((rule) => rule.met)).toEqual([true, true, false])

    act(() => {
      result.current.setPassword('Abcdef12')
    })
    expect(result.current.rules.map((rule) => rule.met)).toEqual([true, true, true])
  })
})
