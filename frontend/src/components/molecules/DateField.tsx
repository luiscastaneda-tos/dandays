import type { ReactNode } from 'react'
import { DateInput, type DateInputProps } from '@/components/atoms/DateInput'
import { FormField, fieldAccessibilityProps } from '@/components/molecules/FormField'

type DateFieldProps = Omit<DateInputProps, 'id' | 'aria-invalid' | 'aria-describedby'> & {
  id: string
  label: ReactNode
  error?: string
  labelAside?: ReactNode
  hint?: ReactNode
  hintId?: string
}

export function DateField({
  id,
  label,
  error,
  labelAside,
  hint,
  hintId,
  ...dateProps
}: DateFieldProps) {
  return (
    <FormField id={id} label={label} error={error} labelAside={labelAside} hint={hint}>
      <DateInput {...fieldAccessibilityProps(id, error, hintId)} {...dateProps} />
    </FormField>
  )
}
