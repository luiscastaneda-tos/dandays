import NextLink from 'next/link'
import type { ComponentProps } from 'react'
import { buttonClassName, type ButtonSize, type ButtonVariant } from '@/components/atoms/Button'

type LinkProps = ComponentProps<typeof NextLink>

type ButtonLinkProps = LinkProps & {
  variant?: ButtonVariant
  size?: ButtonSize
}

const focusStyles =
  'cursor-pointer rounded-sm transition-colors active:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'

export function TextLink({ className = '', ...props }: LinkProps) {
  return (
    <NextLink
      className={`text-primary no-underline hover:text-primary-strong ${focusStyles} ${className}`}
      {...props}
    />
  )
}

export function ActionLink({ className = '', ...props }: LinkProps) {
  return (
    <NextLink
      className={`inline-flex min-h-11 items-center gap-2 text-[15px] font-medium text-primary no-underline hover:text-primary-strong ${focusStyles} ${className}`}
      {...props}
    />
  )
}

export function ButtonLink({
  variant = 'primary',
  size = 'md',
  className = '',
  ...props
}: ButtonLinkProps) {
  return <NextLink className={buttonClassName(variant, className, size)} {...props} />
}
