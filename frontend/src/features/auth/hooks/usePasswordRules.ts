'use client'

import { useState } from 'react'
import { authCopy } from '@/features/auth/copy'
import { passwordRules, type PasswordRuleId } from '@/features/auth/schemas'

export type PasswordRuleStatus = {
  id: PasswordRuleId
  label: string
  met: boolean
}

export function usePasswordRules() {
  const [password, setPassword] = useState('')
  const rules: PasswordRuleStatus[] = passwordRules.map((rule) => ({
    id: rule.id,
    label: authCopy.passwordRules[rule.id],
    met: rule.test(password),
  }))
  return { password, setPassword, rules }
}
