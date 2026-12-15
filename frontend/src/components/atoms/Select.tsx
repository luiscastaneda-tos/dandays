import type { ComponentProps } from 'react'

export type SelectSize = 'md' | 'sm'
export type SelectShape = 'field' | 'pill'

const sizeStyles: Record<SelectSize, string> = {
  md: 'h-12 px-3.5 text-[15px]',
  sm: 'h-10 px-3 text-sm',
}

const shapeStyles: Record<SelectShape, string> = {
  field: 'rounded-field border-line',
  pill: 'rounded-full border-line-soft font-medium',
}

export type SelectProps = Omit<ComponentProps<'select'>, 'size'> & {
  size?: SelectSize
  shape?: SelectShape
}

export function Select({ size = 'md', shape = 'field', className = '', ...props }: SelectProps) {
  return (
    <select
      className={`cursor-pointer border bg-surface text-ink transition-colors focus-visible:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary aria-invalid:border-danger disabled:cursor-not-allowed disabled:opacity-70 ${sizeStyles[size]} ${shapeStyles[shape]} ${className}`.trim()}
      {...props}
    />
  )
}
