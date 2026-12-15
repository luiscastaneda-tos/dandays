import type { ComponentProps } from 'react'

export type TextareaVariant = 'default' | 'plain'

const variantStyles: Record<TextareaVariant, string> = {
  default:
    'w-full rounded-field border border-line bg-surface px-4 py-3 text-[15px] leading-relaxed text-ink placeholder:text-muted focus-visible:border-primary focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary aria-invalid:border-danger disabled:cursor-not-allowed disabled:opacity-70',
  plain:
    'w-full resize-none border-0 bg-transparent text-[15px] leading-relaxed text-ink-soft placeholder:text-muted/70 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-70',
}

export type TextareaProps = ComponentProps<'textarea'> & {
  variant?: TextareaVariant
}

export function Textarea({ variant = 'default', className = '', ...props }: TextareaProps) {
  return <textarea className={`${variantStyles[variant]} ${className}`.trim()} {...props} />
}
