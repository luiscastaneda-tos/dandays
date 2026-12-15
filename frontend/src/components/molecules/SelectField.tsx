import type { ReactNode } from 'react'
import { Select, type SelectProps } from '@/components/atoms/Select'
import { FormField, fieldAccessibilityProps } from '@/components/molecules/FormField'

type SelectFieldProps = Omit<SelectProps, 'id'> & {
  id: string
  label: ReactNode
  error?: string
  labelAside?: ReactNode
  hint?: ReactNode
  hintId?: string
}

export function SelectField({
  id,
  label,
  error,
  labelAside,
  hint,
  hintId,
  className = 'w-full',
  ...selectProps
}: SelectFieldProps) {
  return (
    <FormField id={id} label={label} error={error} labelAside={labelAside} hint={hint}>
      <Select
        {...fieldAccessibilityProps(id, error, hintId)}
        className={className}
        {...selectProps}
      />
    </FormField>
  )
}
