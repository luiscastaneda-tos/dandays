import type { ReactNode } from 'react'
import { Input, type InputProps } from '@/components/atoms/Input'
import { FormField, fieldAccessibilityProps } from '@/components/molecules/FormField'

type TextFieldProps = Omit<InputProps, 'id' | 'className' | 'variant'> & {
  id: string
  label: ReactNode
  error?: string
  labelAside?: ReactNode
  hint?: ReactNode
  hintId?: string
}

export function TextField({
  id,
  label,
  error,
  labelAside,
  hint,
  hintId,
  ...inputProps
}: TextFieldProps) {
  return (
    <FormField id={id} label={label} error={error} labelAside={labelAside} hint={hint}>
      <Input {...fieldAccessibilityProps(id, error, hintId)} {...inputProps} />
    </FormField>
  )
}
