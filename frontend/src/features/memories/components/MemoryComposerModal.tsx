'use client'

import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { useEffect, useReducer, useRef, type FormEvent } from 'react'
import { Avatar } from '@/components/atoms/Avatar'
import { avatarToneFor } from '@/components/atoms/avatar-tone'
import { Button } from '@/components/atoms/Button'
import { Chip, RemovableChip } from '@/components/atoms/Chip'
import { IconButton } from '@/components/atoms/IconButton'
import { Input } from '@/components/atoms/Input'
import { Textarea } from '@/components/atoms/Textarea'
import { UnstyledButton } from '@/components/atoms/UnstyledButton'
import {
  CalendarIcon,
  ChevronRightIcon,
  CloseIcon,
  FolderIcon,
  GlobeIcon,
  LockIcon,
  MapPinIcon,
  MicIcon,
  PhotoIcon,
  PlusIcon,
  SmileIcon,
  UsersIcon,
  VideoIcon,
} from '@/components/atoms/icons'
import { DateField } from '@/components/molecules/DateField'
import { FieldError } from '@/components/molecules/FieldError'
import { InlineAlert } from '@/components/molecules/InlineAlert'
import { Modal } from '@/components/molecules/Modal'
import { SelectField } from '@/components/molecules/SelectField'
import { formatCalendarDateShort } from '@/lib/format-date'
import { getEmotionItem, type EmotionCatalogItem } from '@/lib/emotions'
import { initialsOf } from '@/lib/initials'
import { routes } from '@/lib/routes'
import { createMemoryAction, updateMemoryAction } from '@/features/memories/actions'
import { ComposerUploadStage } from '@/features/memories/components/ComposerUploadStage'
import { EmotionPickerPanel } from '@/features/memories/components/EmotionPickerPanel'
import { MemoryPrivacyModal } from '@/features/memories/components/MemoryPrivacyModal'
import { MentionPickerPanel } from '@/features/memories/components/MentionPickerPanel'
import { memoriesCopy } from '@/features/memories/copy'
import {
  createInitialComposerState,
  memoryComposerReducer,
  type SelectedComposerFile,
} from '@/features/memories/hooks/memoryComposer.reducer'
import { toMemoryPrivacyInput } from '@/features/memories/hooks/memoryPrivacy.reducer'
import { useMediaUploadQueue } from '@/features/memories/hooks/useMediaUploadQueue'
import {
  MAX_UPLOAD_BATCH_FILES,
  MEDIA_FILE_INPUT_ACCEPT,
  validateMediaFile,
} from '@/features/memories/media-validation'
import type { FolderOption, MemoryDetail } from '@/features/memories/types'
import { useProfile } from '@/providers/ProfileProvider'
import { useToast } from '@/providers/ToastProvider'

type MemoryComposerModalProps = {
  open: boolean
  mode: 'create' | 'edit'
  folderOptions: readonly FolderOption[]
  defaultFolderId?: string
  initialMemory?: MemoryDetail
  onClose: () => void
  onSaved: (memory: MemoryDetail) => void
}

export function MemoryComposerModal({
  open,
  mode,
  folderOptions,
  defaultFolderId = '',
  initialMemory,
  onClose,
  onSaved,
}: MemoryComposerModalProps) {
  const router = useRouter()
  const profile = useProfile()
  const toast = useToast()
  const { composer, toasts, upload, validation } = memoriesCopy
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const previewUrlsRef = useRef<string[]>([])

  const [state, dispatch] = useReducer(
    memoryComposerReducer,
    { folderId: defaultFolderId, memory: initialMemory },
    createInitialComposerState,
  )

  const uploadQueue = useMediaUploadQueue({
    memoryId: state.createdForUpload?.id ?? '',
    folderId: state.createdForUpload?.folder.id ?? state.folderId,
  })

  useEffect(() => {
    const urls = previewUrlsRef.current
    return () => {
      for (const url of urls) {
        URL.revokeObjectURL(url)
      }
      urls.length = 0
    }
  }, [])

  const selectedFolder =
    state.folderId === ''
      ? null
      : (folderOptions.find((option) => option.id === state.folderId) ?? null)
  const firstName = profile.displayName.split(/\s+/)[0] ?? profile.displayName
  const isMovingFolder =
    mode === 'edit' && initialMemory !== undefined && state.folderId !== initialMemory.folder.id

  function handleSelectFiles(fileList: FileList | null) {
    if (fileList === null || fileList.length === 0) {
      return
    }
    const remainingSlots = Math.max(0, MAX_UPLOAD_BATCH_FILES - state.files.length)
    const picked = Array.from(fileList).slice(0, remainingSlots)
    const nextItems: SelectedComposerFile[] = picked.map((file, index) => {
      const outcome = validateMediaFile(file)
      const previewUrl =
        outcome.valid && outcome.kind === 'photo' ? URL.createObjectURL(file) : null
      if (previewUrl !== null) {
        previewUrlsRef.current.push(previewUrl)
      }
      return {
        id: `${String(Date.now())}-${String(index)}-${file.name}`,
        file,
        kind: outcome.valid ? outcome.kind : null,
        previewUrl,
        error: outcome.valid ? null : outcome.reason,
      }
    })
    dispatch({ type: 'add_files', items: nextItems })
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    dispatch({ type: 'submit_start' })

    if (mode === 'create') {
      if (state.folderId === '') {
        dispatch({
          type: 'submit_failed',
          formError: null,
          fieldErrors: { folderId: [validation.folderRequired] },
        })
        return
      }
      const result = await createMemoryAction({
        folderId: state.folderId,
        title: state.title,
        description: state.description,
        happenedAt: state.happenedAt,
        place: state.place,
        emotions: state.emotions,
        mentionPersonIds: state.mentions.map((person) => person.id),
        privacy: toMemoryPrivacyInput(state.privacy),
      })
      if (!result.ok) {
        dispatch({
          type: 'submit_failed',
          formError: result.error.fieldErrors === undefined ? result.error.message : null,
          fieldErrors: result.error.fieldErrors,
        })
        return
      }
      if (state.files.length > 0) {
        onSaved(result.data)
        dispatch({ type: 'created_with_files', memory: result.data })
        void uploadQueue.startBatch(
          state.files.map((item) => item.file),
          { memoryId: result.data.id, folderId: result.data.folder.id },
        )
        return
      }
      toast.success(toasts.memoryCreated)
      onSaved(result.data)
      onClose()
      router.push(routes.memoryDetail(result.data.id))
      return
    }

    if (initialMemory === undefined) {
      onClose()
      return
    }

    const result = await updateMemoryAction(initialMemory.id, initialMemory.folder.id, {
      folderId: state.folderId,
      title: state.title,
      description: state.description,
      happenedAt: state.happenedAt,
      place: state.place,
      emotions: state.emotions,
      mentionPersonIds: state.mentions.map((person) => person.id),
    })
    if (!result.ok) {
      dispatch({
        type: 'submit_failed',
        formError: result.error.fieldErrors === undefined ? result.error.message : null,
        fieldErrors: result.error.fieldErrors,
      })
      return
    }
    toast.success(toasts.memoryUpdated)
    onSaved(result.data)
    onClose()
  }

  if (state.createdForUpload !== null) {
    return (
      <Modal
        open={open}
        title={upload.title(state.createdForUpload.title)}
        closeLabel={upload.close}
        onClose={() => undefined}
        busy
        size="md"
      >
        <ComposerUploadStage
          memory={state.createdForUpload}
          queue={uploadQueue}
          onClose={onClose}
        />
      </Modal>
    )
  }

  const formattedDate = formatCalendarDateShort(state.happenedAt === '' ? null : state.happenedAt)
  const submitLabel =
    mode === 'edit'
      ? composer.submitEdit
      : state.files.length > 0
        ? composer.submitCreateWithFiles(state.files.length)
        : composer.submitCreate

  const visibleFiles = state.files.slice(0, 5)
  const overflowFiles = Math.max(0, state.files.length - visibleFiles.length)
  const folderAccess = selectedFolder?.access ?? null
  const selectedEmotionItems = state.emotions
    .map((slug) => getEmotionItem(slug))
    .filter((item): item is EmotionCatalogItem => item !== null)

  let privacyPillLabel: string
  let privacyPillKind: 'public' | 'private' | 'audience' = 'audience'
  if (
    mode === 'edit' &&
    !isMovingFolder &&
    initialMemory?.access !== undefined &&
    initialMemory.access !== null
  ) {
    const editAccess = initialMemory.access
    if (editAccess.isPublic) {
      privacyPillLabel = composer.privacyPillPublic
      privacyPillKind = 'public'
    } else if (editAccess.viewMode === 'only_me' && editAccess.peopleCount === 0) {
      privacyPillLabel = composer.privacyPillOnlyMe
      privacyPillKind = 'private'
    } else if (editAccess.viewMode === 'contacts') {
      privacyPillLabel = composer.privacyPillContacts(0)
    } else if (editAccess.viewMode === 'selected') {
      privacyPillLabel = composer.privacyPillSelected(editAccess.peopleCount)
    } else {
      privacyPillLabel = composer.privacyPillInherited(editAccess.peopleCount)
    }
  } else if (state.privacy.public) {
    privacyPillLabel = composer.privacyPillPublic
    privacyPillKind = 'public'
  } else if (state.privacy.viewMode === 'only_me') {
    const uploadCount =
      state.privacy.uploadMode === 'selected' ? state.privacy.uploadGrants.length : 0
    if (uploadCount > 0) {
      privacyPillLabel = composer.privacyPillSelected(uploadCount)
    } else {
      privacyPillLabel = composer.privacyPillOnlyMe
      privacyPillKind = 'private'
    }
  } else if (state.privacy.viewMode === 'contacts') {
    privacyPillLabel = composer.privacyPillContacts(0)
  } else if (state.privacy.viewMode === 'selected') {
    const uniqueSelected = new Set([
      ...state.privacy.viewGrants.map((item) => `${item.type}:${item.id}`),
      ...(state.privacy.uploadMode === 'selected'
        ? state.privacy.uploadGrants.map((item) => `${item.type}:${item.id}`)
        : []),
    ])
    privacyPillLabel = composer.privacyPillSelected(uniqueSelected.size)
  } else {
    const inheritedBase = folderAccess?.peopleCount ?? 0
    privacyPillLabel = composer.privacyPillInherited(
      inheritedBase + state.privacy.viewGrants.length,
    )
  }

  return (
    <>
      <Modal
        open={open}
        title={mode === 'create' ? composer.createTitle : composer.editTitle}
        closeLabel={composer.close}
        onClose={onClose}
        busy={state.submitting}
        size="lg"
      >
        <form onSubmit={(event) => void handleSubmit(event)} className="flex flex-col gap-4">
          {state.formError !== null ? <InlineAlert>{state.formError}</InlineAlert> : null}

          <div className="flex items-start gap-3">
            <Avatar
              src={profile.avatarUrl}
              alt={profile.displayName}
              initials={initialsOf(profile.displayName)}
              tone={avatarToneFor(profile.id)}
              size="sm"
            />
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <p className="m-0 truncate text-sm font-semibold text-ink">{profile.displayName}</p>
              <div className="flex flex-wrap items-center gap-2">
                <Chip
                  size="sm"
                  aria-label={composer.folderButtonLabel}
                  aria-expanded={state.openPanel === 'folder'}
                  onClick={() => dispatch({ type: 'toggle_panel', panel: 'folder' })}
                  className="min-h-7 border-line bg-canvas py-0.5 text-ink hover:border-primary/40 hover:bg-primary-soft/50"
                >
                  <FolderIcon size={13} className="text-primary" />
                  <span className="max-w-[200px] truncate">
                    {selectedFolder?.name ?? composer.folderPlaceholder}
                  </span>
                </Chip>

                <Chip
                  size="sm"
                  aria-label={composer.privacyButtonAria(privacyPillLabel)}
                  onClick={() => dispatch({ type: 'open_privacy_modal' })}
                  className="min-h-7 border-primary/25 bg-primary-soft py-0.5 text-primary-strong hover:border-primary/45 hover:bg-primary-soft/80"
                >
                  {privacyPillKind === 'public' ? (
                    <GlobeIcon size={13} />
                  ) : privacyPillKind === 'private' ? (
                    <LockIcon size={13} />
                  ) : (
                    <UsersIcon size={13} />
                  )}
                  <span className="max-w-[160px] truncate">{privacyPillLabel}</span>
                  <ChevronRightIcon size={12} className="opacity-75" />
                </Chip>
              </div>
              {state.openPanel !== 'folder' ? (
                <FieldError id="memory-folder-error" message={state.fieldErrors.folderId?.[0]} />
              ) : null}
            </div>
          </div>

          {state.openPanel === 'folder' ? (
            <div className="flex flex-col gap-2 rounded-2xl border border-line-soft bg-canvas/70 p-3">
              <SelectField
                id="memory-folder-select"
                label={composer.folderLabel}
                size="sm"
                value={state.folderId}
                error={state.fieldErrors.folderId?.[0]}
                onChange={(event) => dispatch({ type: 'set_folder', folderId: event.target.value })}
              >
                {state.folderId === '' ? (
                  <option value="">{composer.folderPlaceholder}</option>
                ) : null}
                {folderOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {`${'\u00A0\u00A0'.repeat(option.depth)}${option.depth > 0 ? '↳ ' : ''}${option.name}`}
                  </option>
                ))}
              </SelectField>
              {isMovingFolder ? (
                <p className="m-0 text-xs text-warning">{composer.moveFolderWarning}</p>
              ) : null}
            </div>
          ) : null}

          <div className="flex flex-col gap-1">
            <Input
              variant="plain"
              value={state.title}
              maxLength={120}
              autoFocus
              aria-label={composer.titleAriaLabel}
              placeholder={composer.titlePlaceholder}
              onChange={(event) => dispatch({ type: 'set_title', value: event.target.value })}
              className="font-serif text-[26px] leading-snug font-medium placeholder:text-muted/65"
            />
            <FieldError id="memory-title-error" message={state.fieldErrors.title?.[0]} />
          </div>

          <div className="flex flex-col gap-1">
            <Textarea
              variant="plain"
              rows={3}
              value={state.description}
              maxLength={5000}
              aria-label={composer.descriptionAriaLabel}
              placeholder={composer.descriptionPlaceholder(firstName)}
              onChange={(event) => dispatch({ type: 'set_description', value: event.target.value })}
            />
            <FieldError
              id="memory-description-error"
              message={state.fieldErrors.description?.[0]}
            />
          </div>

          {formattedDate !== null ||
          state.place.trim() !== '' ||
          state.mentions.length > 0 ||
          selectedEmotionItems.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {formattedDate !== null ? (
                <RemovableChip
                  icon={<CalendarIcon size={13} />}
                  label={formattedDate}
                  removeLabel={composer.removeChip(formattedDate)}
                  onRemove={() => dispatch({ type: 'set_happened_at', value: '' })}
                />
              ) : null}

              {state.place.trim() !== '' ? (
                <RemovableChip
                  icon={<MapPinIcon size={13} />}
                  label={state.place.trim()}
                  removeLabel={composer.removeChip(state.place.trim())}
                  onRemove={() => dispatch({ type: 'set_place', value: '' })}
                />
              ) : null}

              {selectedEmotionItems.map((item) => (
                <RemovableChip
                  key={item.slug}
                  label={item.label}
                  removeLabel={composer.removeChip(item.label)}
                  onRemove={() => dispatch({ type: 'toggle_emotion', slug: item.slug })}
                />
              ))}

              {state.mentions.length > 0 ? (
                <RemovableChip
                  icon={<UsersIcon size={13} />}
                  label={state.mentions.map((person) => person.displayName).join(', ')}
                  removeLabel={composer.removeChip(composer.addPersons)}
                  onRemove={() => dispatch({ type: 'clear_mentions' })}
                />
              ) : null}
            </div>
          ) : null}

          {mode === 'create' && state.files.length > 0 ? (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {visibleFiles.map((item) => (
                <div
                  key={item.id}
                  className={`relative aspect-square overflow-hidden rounded-xl border ${
                    item.error !== null
                      ? 'border-danger bg-danger-soft'
                      : 'border-line-soft bg-canvas'
                  }`}
                >
                  {item.previewUrl !== null ? (
                    <Image
                      src={item.previewUrl}
                      alt={item.file.name}
                      fill
                      unoptimized
                      className="object-cover"
                    />
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center gap-1 p-2 text-center text-[10px] text-ink-soft">
                      {item.kind === 'video' ? (
                        <VideoIcon size={18} />
                      ) : item.kind === 'audio' ? (
                        <MicIcon size={18} />
                      ) : (
                        <PhotoIcon size={18} />
                      )}
                      <span className="line-clamp-2 break-all">{item.error ?? item.file.name}</span>
                    </div>
                  )}
                  <IconButton
                    variant="dark"
                    size="xs"
                    aria-label={composer.removeFile(item.file.name)}
                    onClick={() => dispatch({ type: 'remove_file', id: item.id })}
                    className="absolute top-1 right-1"
                  >
                    <CloseIcon size={11} />
                  </IconButton>
                </div>
              ))}

              {overflowFiles > 0 ? (
                <div className="flex aspect-square items-center justify-center rounded-xl border border-line-soft bg-canvas text-sm font-semibold text-ink-soft">
                  +{overflowFiles}
                </div>
              ) : state.files.length < MAX_UPLOAD_BATCH_FILES ? (
                <UnstyledButton
                  aria-label={composer.addMoreFiles}
                  onClick={() => fileInputRef.current?.click()}
                  className="flex aspect-square items-center justify-center rounded-xl border border-dashed border-line text-muted transition-colors hover:border-primary hover:text-primary"
                >
                  <PlusIcon size={18} />
                </UnstyledButton>
              ) : null}
            </div>
          ) : null}

          {state.openPanel === 'date' ? (
            <div className="rounded-2xl border border-line-soft bg-canvas/70 p-3">
              <DateField
                id="memory-date-input"
                label={composer.dateLabel}
                size="sm"
                value={state.happenedAt}
                error={state.fieldErrors.happenedAt?.[0]}
                onValueChange={(value) => dispatch({ type: 'set_happened_at', value })}
              />
            </div>
          ) : null}

          {state.openPanel === 'place' ? (
            <div className="flex items-center gap-2 rounded-2xl border border-line-soft bg-canvas/70 p-3">
              <Input
                size="sm"
                value={state.place}
                maxLength={200}
                placeholder={composer.placePlaceholder}
                onChange={(event) => dispatch({ type: 'set_place', value: event.target.value })}
                className="flex-1"
              />
              <Button
                variant="secondary"
                size="sm"
                onClick={() => dispatch({ type: 'close_panel' })}
              >
                {composer.placeApply}
              </Button>
            </div>
          ) : null}

          {state.openPanel === 'emotion' ? (
            <EmotionPickerPanel
              selectedEmotions={state.emotions}
              onToggle={(slug) => dispatch({ type: 'toggle_emotion', slug })}
            />
          ) : null}

          {state.openPanel === 'persons' ? (
            <MentionPickerPanel
              selectedPersons={state.mentions}
              onToggle={(person) => dispatch({ type: 'toggle_mention', person })}
              onCreated={(person) => dispatch({ type: 'add_mention', person })}
            />
          ) : null}

          <div className="flex items-center justify-between gap-2 rounded-2xl border border-line-soft px-3.5 py-2.5">
            <span className="text-xs font-medium text-ink-soft">{composer.addToMemory}</span>
            <div className="flex items-center gap-1">
              {mode === 'create' ? (
                <>
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept={MEDIA_FILE_INPUT_ACCEPT}
                    className="sr-only"
                    onChange={(event) => {
                      handleSelectFiles(event.target.files)
                      event.target.value = ''
                    }}
                  />
                  <IconButton
                    aria-label={composer.addPhotos}
                    title={composer.addPhotos}
                    active={state.files.length > 0}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <PhotoIcon size={18} />
                  </IconButton>
                </>
              ) : null}

              <IconButton
                aria-label={composer.addDate}
                title={composer.addDate}
                aria-pressed={state.openPanel === 'date' || state.happenedAt !== ''}
                active={state.openPanel === 'date' || state.happenedAt !== ''}
                onClick={() => dispatch({ type: 'toggle_panel', panel: 'date' })}
              >
                <CalendarIcon size={18} />
              </IconButton>

              <IconButton
                aria-label={composer.addPlace}
                title={composer.addPlace}
                aria-pressed={state.openPanel === 'place' || state.place.trim() !== ''}
                active={state.openPanel === 'place' || state.place.trim() !== ''}
                onClick={() => dispatch({ type: 'toggle_panel', panel: 'place' })}
              >
                <MapPinIcon size={18} />
              </IconButton>

              <IconButton
                aria-label={composer.addEmotion}
                title={composer.addEmotion}
                aria-pressed={state.openPanel === 'emotion' || state.emotions.length > 0}
                active={state.openPanel === 'emotion' || state.emotions.length > 0}
                onClick={() => dispatch({ type: 'toggle_panel', panel: 'emotion' })}
              >
                <SmileIcon size={18} />
              </IconButton>

              <IconButton
                aria-label={composer.addPersons}
                title={composer.addPersons}
                aria-pressed={state.openPanel === 'persons' || state.mentions.length > 0}
                active={state.openPanel === 'persons' || state.mentions.length > 0}
                onClick={() => dispatch({ type: 'toggle_panel', panel: 'persons' })}
              >
                <UsersIcon size={18} />
              </IconButton>
            </div>
          </div>

          <Button
            type="submit"
            size="sm"
            loading={state.submitting}
            disabled={state.title.trim() === ''}
            className="w-full"
          >
            {submitLabel}
          </Button>
        </form>
      </Modal>

      {state.privacyModalOpen && mode === 'create' ? (
        <MemoryPrivacyModal
          key={`draft-privacy-${state.folderId}`}
          open
          folderId={state.folderId}
          folderName={selectedFolder?.name ?? null}
          folderAccess={folderAccess}
          initialDraft={state.privacy}
          ownerName={profile.displayName}
          onClose={() => dispatch({ type: 'close_privacy_modal' })}
          onApplyDraft={(nextPrivacy) => dispatch({ type: 'set_privacy', privacy: nextPrivacy })}
        />
      ) : null}

      {state.privacyModalOpen && mode === 'edit' && initialMemory !== undefined ? (
        <MemoryPrivacyModal
          key={`edit-privacy-${initialMemory.id}`}
          open
          memoryId={initialMemory.id}
          folderId={state.folderId}
          memoryTitle={state.title.trim() !== '' ? state.title : initialMemory.title}
          ownerName={initialMemory.owner.displayName}
          onClose={() => dispatch({ type: 'close_privacy_modal' })}
          onSaved={() => {
            dispatch({ type: 'close_privacy_modal' })
            onSaved(initialMemory)
          }}
        />
      ) : null}
    </>
  )
}
