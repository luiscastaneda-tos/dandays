import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { usePasswordRules } from '@/hooks/usePasswordRules'
import { passwordRulesCopy } from '@/lib/password-rules'

describe('usePasswordRules', () => {
  it('starts empty with all rules unmet and localized labels', () => {
    const { result } = renderHook(() => usePasswordRules())

    expect(result.current.password).toBe('')
    expect(result.current.rules).toEqual([
      { id: 'length', label: passwordRulesCopy.length, met: false },
      { id: 'lettersAndNumbers', label: passwordRulesCopy.lettersAndNumbers, met: false },
      { id: 'uppercase', label: passwordRulesCopy.uppercase, met: false },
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
