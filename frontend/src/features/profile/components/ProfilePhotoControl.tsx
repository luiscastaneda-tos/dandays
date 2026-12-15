'use client'

import { useRef, type ChangeEvent } from 'react'
import { Avatar } from '@/components/atoms/Avatar'
import { Button } from '@/components/atoms/Button'
import { IconButton } from '@/components/atoms/IconButton'
import { CameraIcon, TrashIcon, UploadIcon } from '@/components/atoms/icons'
import { Spinner } from '@/components/atoms/Spinner'
import { UnstyledButton } from '@/components/atoms/UnstyledButton'
import { InlineAlert } from '@/components/molecules/InlineAlert'
import { Modal } from '@/components/molecules/Modal'
import { avatarContentTypes } from '@/lib/avatar-upload'
import { initialsOf } from '@/lib/initials'
import { profileCopy } from '@/features/profile/copy'

type ProfilePhotoControlProps = {
  avatarUrl: string | null
  displayName: string
  username: string
  busy: boolean
  error: string | null
  menuOpen: boolean
  onOpenMenu: (open: boolean) => void
  onSelectFile: (file: File) => void
  onRemovePhoto: () => void
}

export function ProfilePhotoControl({
  avatarUrl,
  displayName,
  username,
  busy,
  error,
  menuOpen,
  onOpenMenu,
  onSelectFile,
  onRemovePhoto,
}: ProfilePhotoControlProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const { fields, edit } = profileCopy
  const hasPhoto = avatarUrl !== null
  const initials = initialsOf(displayName)

  function openFilePicker() {
    onOpenMenu(false)
    fileInputRef.current?.click()
  }

  function handleCircleClick() {
    if (busy) {
      return
    }
    if (hasPhoto) {
      onOpenMenu(true)
      return
    }
    openFilePicker()
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file !== undefined) {
      onSelectFile(file)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <input
        ref={fileInputRef}
        type="file"
        accept={avatarContentTypes.join(',')}
        disabled={busy}
        onChange={handleFileChange}
        className="sr-only"
      />

      <div className="flex flex-col items-center gap-3 md:flex-row md:items-center md:gap-5">
        <div className="relative flex-none">
          <Avatar src={avatarUrl} alt={displayName} initials={initials} size="lg" />
          {busy ? (
            <div
              role="status"
              aria-label={edit.photoUploadingTitle}
              className="absolute inset-0 flex items-center justify-center rounded-full bg-ink/55 text-on-primary"
            >
              <Spinner size={22} />
            </div>
          ) : null}
          <IconButton
            variant="primary"
            size="sm"
            disabled={busy}
            aria-label={fields.avatarButtonLabel}
            title={fields.avatarButtonLabel}
            onClick={handleCircleClick}
            className="absolute right-0 bottom-0 border-2 border-surface shadow-sm"
          >
            <CameraIcon size={15} />
          </IconButton>
        </div>

        <div className="text-center md:hidden">
          <p className="m-0 font-serif text-2xl font-medium text-ink">{displayName}</p>
          <p className="m-0 text-sm text-muted">@{username}</p>
        </div>

        <div className="hidden flex-1 flex-col gap-2 md:flex">
          {busy ? (
            <div role="status" className="flex flex-col gap-0.5">
              <p className="m-0 text-sm font-semibold text-ink">{edit.photoUploadingTitle}</p>
              <p className="m-0 text-xs text-muted">{edit.photoUploadingHint}</p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="secondary" size="sm" onClick={openFilePicker}>
                  <CameraIcon size={15} />
                  {hasPhoto ? fields.avatarChange : fields.avatarUpload}
                </Button>
                {hasPhoto ? (
                  <Button variant="danger-ghost" size="sm" onClick={() => onOpenMenu(true)}>
                    <TrashIcon size={15} />
                    {fields.avatarRemove}
                  </Button>
                ) : null}
              </div>
              <p className="m-0 text-xs text-muted">{fields.avatarHint}</p>
            </>
          )}
        </div>
      </div>

      {busy ? (
        <p role="status" className="m-0 text-center text-xs text-muted md:hidden">
          {edit.photoUploadingTitle} {edit.photoUploadingHint}
        </p>
      ) : null}

      {error !== null ? <InlineAlert>{error}</InlineAlert> : null}

      <Modal
        open={menuOpen}
        title={edit.photoMenuTitle}
        closeLabel={edit.photoMenuClose}
        onClose={() => onOpenMenu(false)}
        size="sm"
      >
        <div className="flex flex-col gap-2">
          <UnstyledButton
            onClick={openFilePicker}
            className="flex min-h-11 w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left text-sm font-medium text-ink transition-colors hover:bg-surface-hover"
          >
            <UploadIcon size={17} className="text-primary" />
            <span>{fields.avatarUploadAnother}</span>
          </UnstyledButton>
          {hasPhoto ? (
            <UnstyledButton
              onClick={onRemovePhoto}
              className="flex min-h-11 w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left text-sm font-medium text-danger transition-colors hover:bg-danger-soft"
            >
              <TrashIcon size={17} />
              <span>{fields.avatarRemoveMenu}</span>
            </UnstyledButton>
          ) : null}
          <p className="m-0 px-3.5 pt-1 text-xs text-muted">{edit.photoRemoveNote}</p>
        </div>
      </Modal>
    </div>
  )
}
