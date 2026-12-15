import type { ComponentProps } from 'react'

export type IconButtonVariant = 'ghost' | 'surface' | 'primary' | 'dark'
export type IconButtonSize = 'xs' | 'sm' | 'md' | 'lg'

const sizeStyles: Record<IconButtonSize, string> = {
  xs: 'size-5',
  sm: 'size-8',
  md: 'size-9',
  lg: 'size-13 shadow-toast active:scale-95',
}

const variantStyles: Record<IconButtonVariant, string> = {
  ghost: 'text-ink-soft hover:bg-surface-hover hover:text-ink focus-visible:outline-primary',
  surface:
    'border border-line bg-surface text-ink-soft hover:bg-surface-hover hover:text-ink focus-visible:outline-primary',
  primary:
    'bg-primary text-on-primary hover:bg-primary-hover active:bg-primary-strong focus-visible:outline-primary',
  dark: 'bg-ink/70 text-on-primary hover:bg-ink/90 focus-visible:outline-on-primary',
}

const activeStyles: Record<IconButtonVariant, string> = {
  ghost: 'bg-primary-soft text-primary hover:bg-primary-soft hover:text-primary-strong',
  surface: 'border-primary/40 bg-primary-soft text-primary-strong',
  primary: 'bg-primary-strong text-on-primary',
  dark: 'bg-on-primary/25 text-on-primary',
}

export type IconButtonProps = Omit<ComponentProps<'button'>, 'aria-label'> & {
  'aria-label': string
  variant?: IconButtonVariant
  size?: IconButtonSize
  active?: boolean
}

export function IconButton({
  variant = 'ghost',
  size = 'md',
  active = false,
  type = 'button',
  className = '',
  ...props
}: IconButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex flex-none cursor-pointer items-center justify-center rounded-full transition-[color,background-color,border-color,transform] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${sizeStyles[size]} ${active ? activeStyles[variant] : variantStyles[variant]} ${className}`.trim()}
      {...props}
    />
  )
}
