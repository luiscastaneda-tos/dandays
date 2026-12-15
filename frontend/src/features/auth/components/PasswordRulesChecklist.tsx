import { Checklist, ChecklistItem } from '@/components/molecules/Checklist'
import { authCopy } from '@/features/auth/copy'
import type { PasswordRuleStatus } from '@/features/auth/hooks/usePasswordRules'

export function PasswordRulesChecklist({ id, rules }: { id: string; rules: PasswordRuleStatus[] }) {
  return (
    <Checklist id={id}>
      {rules.map((rule) => (
        <ChecklistItem
          key={rule.id}
          status={rule.met ? 'met' : 'pending'}
          statusLabel={rule.met ? authCopy.passwordRules.met : authCopy.passwordRules.pending}
        >
          {rule.label}
        </ChecklistItem>
      ))}
    </Checklist>
  )
}
