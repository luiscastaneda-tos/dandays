import type { ComponentProps } from 'react'
import { Spinner } from '@/components/atoms/Spinner'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'danger-ghost'

export type ButtonSize = 'md' | 'sm'

const baseStyles =
  'inline-flex cursor-pointer select-none items-center justify-center gap-2.5 font-semibold transition-[color,background-color,border-color,transform,opacity] duration-150 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-70 disabled:active:scale-100'

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    'rounded-full bg-primary text-on-primary hover:bg-primary-hover active:bg-primary-strong focus-visible:outline-primary disabled:hover:bg-primary',
  secondary:
    'rounded-full border border-line bg-surface text-primary-hover hover:bg-surface-hover active:bg-line-soft focus-visible:outline-primary disabled:hover:bg-surface',
  ghost:
    'rounded-sm font-medium text-primary hover:bg-primary-soft/50 hover:text-primary-strong active:bg-primary-soft focus-visible:outline-primary disabled:hover:bg-transparent',
  danger:
    'rounded-full bg-danger text-on-danger hover:bg-danger-hover active:bg-danger-strong focus-visible:outline-danger disabled:hover:bg-danger',
  'danger-ghost':
    'rounded-sm font-medium text-danger hover:bg-danger-soft hover:text-danger-strong active:bg-danger-soft focus-visible:outline-danger disabled:hover:bg-transparent',
}

const sizeStyles: Record<ButtonVariant, Record<ButtonSize, string>> = {
  primary: { md: 'min-h-[54px] px-6 text-base', sm: 'min-h-11 px-4.5 text-sm' },
  secondary: { md: 'min-h-12 px-6 text-[15px]', sm: 'min-h-11 px-4.5 text-sm' },
  ghost: { md: 'min-h-11 px-2 text-[15px]', sm: 'min-h-9 px-2 text-sm' },
  danger: { md: 'min-h-12 px-6 text-[15px]', sm: 'min-h-11 px-4.5 text-sm' },
  'danger-ghost': { md: 'min-h-11 px-2 text-[15px]', sm: 'min-h-9 px-2 text-sm' },
}

const spinnerSizeByVariant: Record<ButtonVariant, number> = {
  primary: 18,
  secondary: 16,
  ghost: 16,
  danger: 16,
  'danger-ghost': 16,
}

export function buttonClassName(
  variant: ButtonVariant = 'primary',
  className = '',
  size: ButtonSize = 'md',
): string {
  return `${baseStyles} ${variantStyles[variant]} ${sizeStyles[variant][size]} ${className}`.trim()
}

export type ButtonProps = ComponentProps<'button'> & {
  variant?: ButtonVariant
  size?: ButtonSize
  loading?: boolean
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  type = 'button',
  className = '',
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={loading || disabled}
      className={buttonClassName(variant, className, size)}
      {...props}
    >
      {children}
      {loading ? <Spinner size={spinnerSizeByVariant[variant]} /> : null}
    </button>
  )
}
