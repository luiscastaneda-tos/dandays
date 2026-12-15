'use client'

import { useState, type ReactNode } from 'react'
import { EyeIcon, EyeOffIcon } from '@/components/atoms/icons'
import { Input, type InputProps } from '@/components/atoms/Input'
import { FormField, fieldAccessibilityProps } from '@/components/molecules/FormField'

type PasswordFieldProps = Omit<InputProps, 'id' | 'type' | 'className' | 'variant' | 'padding'> & {
  id: string
  label: ReactNode
  showLabel: string
  hideLabel: string
  error?: string
  labelAside?: ReactNode
  hint?: ReactNode
  hintId?: string
}

export function PasswordField({
  id,
  label,
  showLabel,
  hideLabel,
  error,
  labelAside,
  hint,
  hintId,
  ...inputProps
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false)

  return (
    <FormField id={id} label={label} error={error} labelAside={labelAside} hint={hint}>
      <div className="relative">
        <Input
          padding="trailing-action"
          type={visible ? 'text' : 'password'}
          {...fieldAccessibilityProps(id, error, hintId)}
          {...inputProps}
        />
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? hideLabel : showLabel}
          aria-controls={id}
          className="absolute top-1 right-1 flex size-11 cursor-pointer items-center justify-center rounded-[10px] text-muted transition-colors hover:bg-surface-hover hover:text-ink active:bg-line-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          {visible ? <EyeOffIcon /> : <EyeIcon />}
        </button>
      </div>
    </FormField>
  )
}
