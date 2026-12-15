'use client'

import { useEffect, useId, useRef, type ReactNode } from 'react'
import { CloseIcon } from '@/components/atoms/icons'

type ModalSize = 'sm' | 'md' | 'lg'

const sizeStyles: Record<ModalSize, string> = {
  sm: 'max-w-[420px]',
  md: 'max-w-[500px]',
  lg: 'max-w-[600px]',
}

const activeModalStack: string[] = []

type ModalProps = {
  open: boolean
  title?: string
  ariaLabel?: string
  closeLabel: string
  onClose: () => void
  busy?: boolean
  size?: ModalSize
  children: ReactNode
}

export function Modal({
  open,
  title,
  ariaLabel,
  closeLabel,
  onClose,
  busy = false,
  size = 'md',
  children,
}: ModalProps) {
  const modalId = useId()
  const titleId = useId()
  const closeHandlerRef = useRef(onClose)
  const busyRef = useRef(busy)

  useEffect(() => {
    closeHandlerRef.current = onClose
    busyRef.current = busy
  })

  useEffect(() => {
    if (!open) {
      return
    }
    const previousOverflow = document.body.style.overflow
    activeModalStack.push(modalId)
    document.body.style.overflow = 'hidden'

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape' || busyRef.current) {
        return
      }
      if (activeModalStack.at(-1) === modalId) {
        event.stopPropagation()
        closeHandlerRef.current()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      const index = activeModalStack.lastIndexOf(modalId)
      if (index !== -1) {
        activeModalStack.splice(index, 1)
      }
      if (activeModalStack.length === 0) {
        document.body.style.overflow = previousOverflow
      }
    }
  }, [modalId, open])

  if (!open) {
    return null
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/45 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
      onClick={(event) => {
        if (!busy && event.target === event.currentTarget) {
          onClose()
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={title === undefined ? undefined : titleId}
        aria-label={title === undefined ? ariaLabel : undefined}
        className={`flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-card bg-surface shadow-memo sm:rounded-card ${sizeStyles[size]}`}
      >
        <div
          className={`flex items-center gap-3 px-6 pt-5 pb-2 ${
            title === undefined ? 'justify-end' : 'justify-between pt-6'
          }`}
        >
          {title === undefined ? null : (
            <h2
              id={titleId}
              className="m-0 font-serif text-[26px] leading-tight font-medium tracking-[-0.015em] text-ink"
            >
              {title}
            </h2>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label={closeLabel}
            className="inline-flex size-9 cursor-pointer items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-hover hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50"
          >
            <CloseIcon size={18} />
          </button>
        </div>
        <div className="overflow-y-auto px-6 pt-3 pb-6">{children}</div>
      </div>
    </div>
  )
}
