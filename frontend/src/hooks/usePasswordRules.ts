'use client'

import { useState } from 'react'
import { passwordRules, passwordRulesCopy, type PasswordRuleId } from '@/lib/password-rules'

export type PasswordRuleStatus = {
  id: PasswordRuleId
  label: string
  met: boolean
}

export function usePasswordRules(initialValue = '') {
  const [password, setPassword] = useState(initialValue)
  const rules: PasswordRuleStatus[] = passwordRules.map((rule) => ({
    id: rule.id,
    label: passwordRulesCopy[rule.id],
    met: rule.test(password),
  }))
  return { password, setPassword, rules }
}
