import { Checklist, ChecklistItem } from '@/components/molecules/Checklist'

export type PasswordRuleChecklistItem = {
  id: string
  label: string
  met: boolean
}

type PasswordRulesChecklistProps = {
  id: string
  rules: readonly PasswordRuleChecklistItem[]
  metLabel: string
  pendingLabel: string
  matchRule?: {
    label: string
    met: boolean
  }
}

export function PasswordRulesChecklist({
  id,
  rules,
  metLabel,
  pendingLabel,
  matchRule,
}: PasswordRulesChecklistProps) {
  return (
    <Checklist id={id}>
      {rules.map((rule) => (
        <ChecklistItem
          key={rule.id}
          status={rule.met ? 'met' : 'pending'}
          statusLabel={rule.met ? metLabel : pendingLabel}
        >
          {rule.label}
        </ChecklistItem>
      ))}
      {matchRule === undefined ? null : (
        <ChecklistItem
          status={matchRule.met ? 'met' : 'pending'}
          statusLabel={matchRule.met ? metLabel : pendingLabel}
        >
          {matchRule.label}
        </ChecklistItem>
      )}
    </Checklist>
  )
}
