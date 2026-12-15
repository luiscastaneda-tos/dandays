import type { ComponentProps } from 'react'

export type TextInputType = 'text' | 'email' | 'password' | 'tel' | 'url' | 'number'
export type InputPadding = 'default' | 'trailing-action'
export type InputSize = 'md' | 'sm'
export type InputVariant = 'default' | 'plain'

const defaultBaseStyles =
  'w-full rounded-field border border-line bg-surface text-ink placeholder:text-muted focus-visible:border-primary focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary aria-invalid:border-danger disabled:cursor-not-allowed disabled:opacity-70'

const plainBaseStyles =
  'w-full border-0 bg-transparent text-ink placeholder:text-muted/70 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-70'

const sizeStyles: Record<InputSize, string> = {
  md: 'h-[52px] text-base',
  sm: 'h-10 rounded-xl text-sm',
}

const paddingStyles: Record<InputSize, Record<InputPadding, string>> = {
  md: { default: 'px-4', 'trailing-action': 'pr-[52px] pl-4' },
  sm: { default: 'px-3', 'trailing-action': 'pr-10 pl-3' },
}

export type InputProps = Omit<ComponentProps<'input'>, 'type' | 'size'> & {
  type?: TextInputType
  padding?: InputPadding
  size?: InputSize
  variant?: InputVariant
}

export function Input({
  type = 'text',
  padding = 'default',
  size = 'md',
  variant = 'default',
  className = '',
  ...props
}: InputProps) {
  const styles =
    variant === 'plain'
      ? `${plainBaseStyles} ${className}`
      : `${defaultBaseStyles} ${sizeStyles[size]} ${paddingStyles[size][padding]} ${className}`

  return <input type={type} className={styles.trim()} {...props} />
}
