import type { ComponentProps } from 'react'

export function Radio({ className = '', ...props }: Omit<ComponentProps<'input'>, 'type'>) {
  return (
    <input
      type="radio"
      className={`mt-px size-[18px] flex-none cursor-pointer accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed ${className}`.trim()}
      {...props}
    />
  )
}
