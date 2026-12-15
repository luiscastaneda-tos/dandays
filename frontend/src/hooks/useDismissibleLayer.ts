'use client'

import { useEffect, type RefObject } from 'react'

export type DismissReason = 'escape' | 'outside'

export function useDismissibleLayer(
  ref: RefObject<HTMLElement | null>,
  enabled: boolean,
  onDismiss: (reason: DismissReason) => void,
) {
  useEffect(() => {
    if (!enabled) {
      return
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onDismiss('escape')
      }
    }
    function handlePointerDown(event: PointerEvent) {
      if (ref.current !== null && !ref.current.contains(event.target as Node)) {
        onDismiss('outside')
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    document.addEventListener('pointerdown', handlePointerDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('pointerdown', handlePointerDown)
    }
  }, [ref, enabled, onDismiss])
}
