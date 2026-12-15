'use client'

import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { Avatar, type AvatarSize } from '@/components/atoms/Avatar'
import type { AvatarTone } from '@/components/atoms/avatar-tone'
import { Button, buttonClassName } from '@/components/atoms/Button'
import { CameraIcon } from '@/components/atoms/icons'
import { FieldError } from '@/components/molecules/FieldError'

type AvatarPickerProps = {
  id: string
  name?: string
  accept: string
  initials: string
  uploadLabel: string
  changeLabel: string
  removeLabel: string
  previewAlt: string
  hint: string
  error?: string
  initialSrc?: string | null
  canRemoveInitial?: boolean
  size?: AvatarSize
  tone?: AvatarTone
  layout?: 'responsive' | 'row'
  onFileChange?: (file: File | null) => void
  onRemove?: () => void
}

type LocalSelection = {
  previewUrl: string | null
}

export function AvatarPicker({
  id,
  name,
  accept,
  initials,
  uploadLabel,
  changeLabel,
  removeLabel,
  previewAlt,
  hint,
  error,
  initialSrc = null,
  canRemoveInitial = false,
  size = 'lg',
  tone = 'lilac',
  layout = 'responsive',
  onFileChange,
  onRemove,
}: AvatarPickerProps) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [selection, setSelection] = useState<LocalSelection | null>(null)
  const localPreviewUrl = selection?.previewUrl ?? null
  const shownSrc = selection !== null ? localPreviewUrl : initialSrc
  const hasPhoto = shownSrc !== null || selection !== null
  const showRemove = selection !== null || canRemoveInitial
  const hintId = `${id}-hint`
  const errorId = `${id}-error`

  useEffect(() => {
    return () => {
      if (localPreviewUrl !== null) {
        URL.revokeObjectURL(localPreviewUrl)
      }
    }
  }, [localPreviewUrl])

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (file === undefined) {
      setSelection(null)
      onFileChange?.(null)
      return
    }
    setSelection({ previewUrl: file.size > 0 ? URL.createObjectURL(file) : null })
    onFileChange?.(file)
  }

  function handleRemove() {
    if (selection !== null) {
      if (inputRef.current !== null) {
        inputRef.current.value = ''
      }
      setSelection(null)
      onFileChange?.(null)
      return
    }
    onRemove?.()
  }

  const wrapperClass =
    layout === 'row'
      ? 'flex items-center gap-4'
      : 'flex flex-col items-center gap-3 py-2 md:flex-row md:gap-5 md:py-0'
  const controlsAlignClass = layout === 'row' ? 'items-start' : 'items-center md:items-start'
  const buttonsAlignClass = layout === 'row' ? 'justify-start' : 'justify-center md:justify-start'

  return (
    <div className={wrapperClass}>
      <Avatar src={shownSrc} alt={previewAlt} initials={initials} size={size} tone={tone} />
      <div className={`flex flex-1 flex-col gap-2 ${controlsAlignClass}`}>
        <div className={`flex flex-wrap items-center gap-2 ${buttonsAlignClass}`}>
          <input
            ref={inputRef}
            id={id}
            name={name}
            type="file"
            accept={accept}
            onChange={handleChange}
            aria-describedby={error === undefined ? hintId : `${hintId} ${errorId}`}
            aria-invalid={error === undefined ? undefined : true}
            className="peer sr-only"
          />
          <label
            htmlFor={id}
            className={buttonClassName(
              'secondary',
              'cursor-pointer peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary',
              'sm',
            )}
          >
            <CameraIcon size={16} />
            {hasPhoto ? changeLabel : uploadLabel}
          </label>
          {showRemove ? (
            <Button variant="ghost" size="sm" onClick={handleRemove}>
              {removeLabel}
            </Button>
          ) : null}
        </div>
        <span id={hintId} className="text-xs text-muted">
          {hint}
        </span>
        <FieldError id={errorId} message={error} />
      </div>
    </div>
  )
}
