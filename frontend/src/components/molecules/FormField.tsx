import type { ReactNode } from 'react'
import { Label } from '@/components/atoms/Label'
import { FieldError } from '@/components/molecules/FieldError'

export type FormFieldProps = {
  id: string
  label: ReactNode
  error?: string
  labelAside?: ReactNode
  hint?: ReactNode
  children: ReactNode
}

export function fieldAccessibilityProps(id: string, error?: string, hintId?: string) {
  const errorId = `${id}-error`
  const describedBy = [hintId, error === undefined ? undefined : errorId]
    .filter((value) => value !== undefined)
    .join(' ')

  return {
    id,
    'aria-invalid': error === undefined ? undefined : (true as const),
    'aria-describedby': describedBy === '' ? undefined : describedBy,
  }
}

export function FormField({ id, label, error, labelAside, hint, children }: FormFieldProps) {
  return (
    <div className="flex flex-col gap-1.5 lg:gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <Label htmlFor={id}>{label}</Label>
        {labelAside}
      </div>
      {children}
      {hint}
      <FieldError id={`${id}-error`} message={error} />
    </div>
  )
}
