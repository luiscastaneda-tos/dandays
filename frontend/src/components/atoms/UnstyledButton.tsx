import type { ComponentProps } from 'react'

export function UnstyledButton({
  type = 'button',
  className = '',
  ...props
}: ComponentProps<'button'>) {
  return (
    <button
      type={type}
      className={`cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed ${className}`.trim()}
      {...props}
    />
  )
}
