'use client'

import Image from 'next/image'
import { useEffect, useRef } from 'react'
import { IconButton } from '@/components/atoms/IconButton'
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
  PhotoIcon,
  VideoIcon,
} from '@/components/atoms/icons'
import { publicMemoryCopy } from '@/features/public-memory/copy'
import type { PublicMemoryMediaItem } from '@/features/public-memory/types'

export type IndexedPublicMediaItem = PublicMemoryMediaItem & {
  pageIndex: number
}

type PublicMemoryLightboxProps = {
  items: readonly IndexedPublicMediaItem[]
  activeMediaId: string | null
  failedMediaIds: readonly string[]
  onSelect: (mediaId: string) => void
  onClose: () => void
  onMediaError: (mediaId: string, pageIndex: number, url: string) => void
}

const { lightbox, gallery } = publicMemoryCopy

export function PublicMemoryLightbox({
  items,
  activeMediaId,
  failedMediaIds,
  onSelect,
  onClose,
  onMediaError,
}: PublicMemoryLightboxProps) {
  const closeButtonRef = useRef<HTMLButtonElement | null>(null)

  const currentIndex =
    activeMediaId === null ? -1 : items.findIndex((item) => item.id === activeMediaId)
  const activeItem = currentIndex >= 0 ? (items[currentIndex] ?? null) : null
  const previousItem = currentIndex > 0 ? (items[currentIndex - 1] ?? null) : null
  const nextItem =
    currentIndex >= 0 && currentIndex < items.length - 1 ? (items[currentIndex + 1] ?? null) : null

  const isOpen = activeItem !== null

  useEffect(() => {
    if (!isOpen) {
      return
    }
    const previousOverflow = document.body.style.overflow
    const previousActive =
      document.activeElement instanceof HTMLElement ? document.activeElement : null
    document.body.style.overflow = 'hidden'
    closeButtonRef.current?.focus()

    return () => {
      document.body.style.overflow = previousOverflow
      previousActive?.focus()
    }
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) {
      return
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      } else if (event.key === 'ArrowLeft' && previousItem !== null) {
        event.preventDefault()
        onSelect(previousItem.id)
      } else if (event.key === 'ArrowRight' && nextItem !== null) {
        event.preventDefault()
        onSelect(nextItem.id)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen, nextItem, onClose, onSelect, previousItem])

  if (activeItem === null) {
    return null
  }

  const isFailed = failedMediaIds.includes(activeItem.id)

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={lightbox.ariaLabel}
      className="fixed inset-0 z-50 flex flex-col bg-ink/95 text-on-primary"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose()
        }
      }}
    >
      <div className="flex items-center justify-between px-4 py-3">
        <span className="rounded-full bg-on-primary/10 px-3 py-1 text-xs font-medium text-on-primary/90">
          {lightbox.counter(currentIndex + 1, items.length)}
        </span>
        <IconButton
          ref={closeButtonRef}
          variant="dark"
          size="md"
          aria-label={lightbox.close}
          onClick={onClose}
          className="bg-on-primary/10 hover:bg-on-primary/20"
        >
          <CloseIcon size={18} />
        </IconButton>
      </div>

      <div
        className="relative flex min-h-0 flex-1 items-center justify-center px-12 pb-6"
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            onClose()
          }
        }}
      >
        {previousItem !== null ? (
          <IconButton
            variant="dark"
            size="md"
            aria-label={lightbox.previous}
            onClick={() => onSelect(previousItem.id)}
            className="absolute left-3 z-10 size-10 bg-on-primary/15 hover:bg-on-primary/25"
          >
            <ChevronLeftIcon size={20} />
          </IconButton>
        ) : null}

        {isFailed ? (
          <div className="flex h-64 w-full max-w-md flex-col items-center justify-center gap-3 rounded-2xl bg-on-primary/10 px-6 text-center text-on-primary/80">
            {activeItem.kind === 'video' ? <VideoIcon size={32} /> : <PhotoIcon size={32} />}
            <p className="m-0 text-sm">{gallery.mediaUnavailable}</p>
          </div>
        ) : activeItem.kind === 'photo' ? (
          <div className="relative h-full w-full max-w-4xl">
            <Image
              key={`${activeItem.id}-${activeItem.url}`}
              src={activeItem.url}
              alt={gallery.photoAlt(currentIndex + 1, items.length)}
              fill
              unoptimized
              className="object-contain"
              onError={() => onMediaError(activeItem.id, activeItem.pageIndex, activeItem.url)}
            />
          </div>
        ) : activeItem.kind === 'video' ? (
          <video
            key={`${activeItem.id}-${activeItem.url}`}
            src={activeItem.url}
            controls
            playsInline
            aria-label={gallery.videoAlt(currentIndex + 1, items.length)}
            className="max-h-full max-w-full rounded-xl"
            onError={() => onMediaError(activeItem.id, activeItem.pageIndex, activeItem.url)}
          />
        ) : null}

        {nextItem !== null ? (
          <IconButton
            variant="dark"
            size="md"
            aria-label={lightbox.next}
            onClick={() => onSelect(nextItem.id)}
            className="absolute right-3 z-10 size-10 bg-on-primary/15 hover:bg-on-primary/25"
          >
            <ChevronRightIcon size={20} />
          </IconButton>
        ) : null}
      </div>
    </div>
  )
}
