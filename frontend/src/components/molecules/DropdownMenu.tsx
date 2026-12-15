'use client'

import { useEffect, useRef, useState } from 'react'
import { MoreHorizontalIcon } from '@/components/atoms/icons'

export type DropdownMenuItem = {
  id: string
  label: string
  hint?: string
  danger?: boolean
  disabled?: boolean
  onSelect: () => void
}

type DropdownMenuProps = {
  items: readonly DropdownMenuItem[]
  triggerLabel: string
  align?: 'left' | 'right'
  variant?: 'surface' | 'subtle' | 'dark'
}

const triggerVariantStyles = {
  surface: 'border border-line bg-surface text-ink-soft hover:bg-surface-hover hover:text-ink',
  subtle: 'text-muted hover:bg-surface-hover hover:text-ink',
  dark: 'bg-ink/60 text-on-primary hover:bg-ink/80',
} as const

export function DropdownMenu({
  items,
  triggerLabel,
  align = 'right',
  variant = 'subtle',
}: DropdownMenuProps) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!open) {
      return
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false)
      }
    }
    function handlePointerDown(event: MouseEvent) {
      if (containerRef.current !== null && !containerRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    document.addEventListener('mousedown', handlePointerDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('mousedown', handlePointerDown)
    }
  }, [open])

  if (items.length === 0) {
    return null
  }

  return (
    <div ref={containerRef} className="relative inline-flex">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={triggerLabel}
        onClick={(event) => {
          event.stopPropagation()
          setOpen((current) => !current)
        }}
        className={`inline-flex size-9 cursor-pointer items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${triggerVariantStyles[variant]}`}
      >
        <MoreHorizontalIcon size={18} />
      </button>

      {open ? (
        <div
          role="menu"
          className={`absolute top-full z-30 mt-1.5 min-w-[210px] rounded-2xl border border-line-soft bg-surface p-1.5 shadow-memo ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              role="menuitem"
              disabled={item.disabled}
              onClick={(event) => {
                event.stopPropagation()
                setOpen(false)
                item.onSelect()
              }}
              className={`flex w-full cursor-pointer flex-col items-start gap-0.5 rounded-xl px-3 py-2 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50 ${
                item.danger === true
                  ? 'font-medium text-danger hover:bg-danger-soft'
                  : 'font-medium text-ink hover:bg-surface-hover'
              }`}
            >
              <span>{item.label}</span>
              {item.hint === undefined ? null : (
                <span className="text-[11px] font-normal text-muted">{item.hint}</span>
              )}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}
