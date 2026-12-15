'use client'

import type { ReactNode } from 'react'

function focusOnMount(node: HTMLHeadingElement | null) {
  node?.focus({ preventScroll: true })
}

export function StatusTitle({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h1
      id={id}
      ref={focusOnMount}
      tabIndex={-1}
      className="m-0 font-serif text-[30px] leading-[1.1] font-medium tracking-[-0.02em] outline-none lg:text-[34px]"
    >
      {children}
    </h1>
  )
}
