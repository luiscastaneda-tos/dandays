'use client'

import Image from 'next/image'
import NextLink from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { Avatar } from '@/components/atoms/Avatar'
import { avatarToneFor } from '@/components/atoms/avatar-tone'
import { IconButton } from '@/components/atoms/IconButton'
import { ChevronLeftIcon, ChevronRightIcon, CloseIcon, MicIcon } from '@/components/atoms/icons'
import { ConfirmDialog } from '@/components/molecules/ConfirmDialog'
import { DropdownMenu, type DropdownMenuItem } from '@/components/molecules/DropdownMenu'
import { formatRelativeTime } from '@/lib/format-date'
import { initialsOf } from '@/lib/initials'
import {
  deleteMediaAction,
  setFolderCoverAction,
  setMemoryCoverAction,
} from '@/features/memories/actions'
import { MemoryCommentsSection } from '@/features/memories/components/MemoryCommentsSection'
import { MemoryLikesBar } from '@/features/memories/components/MemoryLikesBar'
import { memoriesCopy } from '@/features/memories/copy'
import type { LikeStateData, MediaItem } from '@/features/memories/types'
import { useProfile } from '@/providers/ProfileProvider'
import { useToast } from '@/providers/ToastProvider'

type MediaLightboxProps = {
  items: readonly MediaItem[]
  activeMediaId: string | null
  memoryId: string
  folderId: string
  folderName: string
  isOwner: boolean
  allMediaHref?: string
  onSelect: (mediaId: string) => void
  onClose: () => void
  onMutated: () => void
  onLikeChange?: (mediaId: string, next: LikeStateData) => void
}

export function MediaLightbox({
  items,
  activeMediaId,
  memoryId,
  folderId,
  folderName,
  isOwner,
  allMediaHref,
  onSelect,
  onClose,
  onMutated,
  onLikeChange,
}: MediaLightboxProps) {
  const profile = useProfile()
  const toast = useToast()
  const { lightbox, folderDialogs, toasts } = memoriesCopy
  const closeButtonRef = useRef<HTMLButtonElement | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const currentIndex =
    activeMediaId === null ? -1 : items.findIndex((item) => item.id === activeMediaId)
  const activeItem = currentIndex >= 0 ? (items[currentIndex] ?? null) : null
  const previousItem = currentIndex > 0 ? (items[currentIndex - 1] ?? null) : null
  const nextItem =
    currentIndex >= 0 && currentIndex < items.length - 1 ? (items[currentIndex + 1] ?? null) : null

  useEffect(() => {
    if (activeItem === null) {
      return
    }
    const previousOverflow = document.body.style.overflow
    const previousActive =
      document.activeElement instanceof HTMLElement ? document.activeElement : null
    document.body.style.overflow = 'hidden'
    closeButtonRef.current?.focus()

    function handleKeyDown(event: KeyboardEvent) {
      if (confirmDelete) {
        return
      }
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
      document.body.style.overflow = previousOverflow
      previousActive?.focus()
    }
  }, [activeItem, confirmDelete, nextItem, onClose, onSelect, previousItem])

  if (activeItem === null) {
    return null
  }

  const isOtherUploader = activeItem.uploadedBy.userId !== profile.id

  async function handleSetMemoryCover() {
    if (activeItem === null) {
      return
    }
    const res = await setMemoryCoverAction(memoryId, folderId, { mediaId: activeItem.id })
    if (!res.ok) {
      toast.error(res.error.message)
      return
    }
    toast.success(toasts.coverUpdated)
    onMutated()
  }

  async function handleSetFolderCover() {
    if (activeItem === null) {
      return
    }
    const res = await setFolderCoverAction(folderId, { mediaId: activeItem.id })
    if (!res.ok) {
      toast.error(res.error.message)
      return
    }
    toast.success(toasts.coverUpdated)
    onMutated()
  }

  async function handleDelete() {
    if (activeItem === null) {
      return
    }
    setDeleting(true)
    const res = await deleteMediaAction(activeItem.id, memoryId, folderId)
    setDeleting(false)
    setConfirmDelete(false)
    if (!res.ok) {
      toast.error(res.error.message)
      return
    }
    toast.success(toasts.mediaDeleted)
    if (nextItem !== null) {
      onSelect(nextItem.id)
    } else if (previousItem !== null) {
      onSelect(previousItem.id)
    } else {
      onClose()
    }
    onMutated()
  }

  const menuItems: DropdownMenuItem[] = []
  if (isOwner && activeItem.kind === 'photo') {
    menuItems.push(
      {
        id: 'memory-cover',
        label: lightbox.useAsMemoryCover,
        onSelect: () => void handleSetMemoryCover(),
      },
      {
        id: 'folder-cover',
        label: lightbox.useAsFolderCover(folderName),
        onSelect: () => void handleSetFolderCover(),
      },
    )
  }
  if (activeItem.url !== null) {
    const downloadUrl = activeItem.url
    menuItems.push({
      id: 'download',
      label: lightbox.download,
      onSelect: () => {
        window.open(downloadUrl, '_blank', 'noopener,noreferrer')
      },
    })
  }
  if (activeItem.canDelete) {
    menuItems.push({
      id: 'delete',
      label: lightbox.deletePhoto,
      hint: isOtherUploader
        ? lightbox.deleteConfirmOtherUploader(activeItem.uploadedBy.displayName)
        : undefined,
      danger: true,
      onSelect: () => setConfirmDelete(true),
    })
  }

  return (
    <>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={lightbox.ariaLabel}
        className="fixed inset-0 z-50 flex flex-col bg-ink/95 text-on-primary lg:flex-row"
      >
        <div className="relative flex min-h-0 flex-1 flex-col">
          <div className="flex items-center justify-between px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-on-primary/10 px-3 py-1 text-xs font-medium text-on-primary/90">
                {lightbox.counter(currentIndex + 1, items.length)}
              </span>
              {allMediaHref !== undefined ? (
                <NextLink
                  href={allMediaHref}
                  className="rounded-full px-3 py-1 text-xs font-semibold text-on-primary/90 transition-colors hover:bg-on-primary/10 focus-visible:outline-2 focus-visible:outline-on-primary"
                >
                  {lightbox.allMedia}
                </NextLink>
              ) : null}
            </div>
            <div className="flex items-center gap-2">
              <DropdownMenu items={menuItems} triggerLabel={lightbox.menuLabel} variant="dark" />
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
          </div>

          <div className="relative flex min-h-0 flex-1 items-center justify-center px-12 pb-6">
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

            {activeItem.kind === 'photo' && activeItem.url !== null ? (
              <div className="relative h-full w-full max-w-4xl">
                <Image
                  src={activeItem.url}
                  alt={lightbox.counter(currentIndex + 1, items.length)}
                  fill
                  unoptimized
                  className="object-contain"
                />
              </div>
            ) : activeItem.kind === 'video' && activeItem.url !== null ? (
              <video
                key={activeItem.id}
                src={activeItem.url}
                controls
                className="max-h-full max-w-full rounded-xl"
              />
            ) : activeItem.kind === 'audio' && activeItem.url !== null ? (
              <div className="flex w-full max-w-md flex-col items-center gap-4 rounded-2xl bg-on-primary/10 p-6 text-center">
                <div className="flex size-14 items-center justify-center rounded-full bg-primary text-on-primary">
                  <MicIcon size={26} />
                </div>
                <p className="m-0 text-sm text-on-primary/85">{lightbox.audioHint}</p>
                <audio key={activeItem.id} src={activeItem.url} controls className="w-full" />
              </div>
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

        <aside className="flex w-full flex-col gap-4 overflow-y-auto border-t border-line-soft bg-surface p-5 text-ink lg:w-[360px] lg:border-t-0 lg:border-l">
          <div className="flex items-center gap-3">
            <Avatar
              src={activeItem.uploadedBy.avatarUrl}
              alt={activeItem.uploadedBy.displayName}
              initials={initialsOf(activeItem.uploadedBy.displayName)}
              tone={avatarToneFor(activeItem.uploadedBy.userId)}
              size="sm"
            />
            <div className="min-w-0">
              <p className="m-0 truncate text-sm font-semibold text-ink">
                {lightbox.uploadedBy(activeItem.uploadedBy.displayName)}
              </p>
              <p className="m-0 text-xs text-muted">{formatRelativeTime(activeItem.createdAt)}</p>
            </div>
          </div>

          <MemoryLikesBar
            key={`media-likes-${activeItem.id}`}
            memoryId={memoryId}
            mediaId={activeItem.id}
            initialLiked={activeItem.likedByMe}
            initialMyReaction={activeItem.myReaction}
            initialReactionCounts={activeItem.reactionCounts}
            initialCount={activeItem.counts.likes}
            onLikeChange={(next) => onLikeChange?.(activeItem.id, next)}
          />

          <MemoryCommentsSection
            key={`media-comments-${activeItem.id}`}
            memoryId={memoryId}
            mediaId={activeItem.id}
            compact
          />
        </aside>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title={lightbox.deleteConfirmTitle}
        description={
          isOtherUploader
            ? lightbox.deleteConfirmOtherUploader(activeItem.uploadedBy.displayName)
            : lightbox.deleteConfirmDescription
        }
        confirmLabel={lightbox.deleteConfirmAction}
        cancelLabel={folderDialogs.cancel}
        closeLabel={folderDialogs.close}
        pending={deleting}
        onConfirm={() => void handleDelete()}
        onClose={() => setConfirmDelete(false)}
      />
    </>
  )
}
