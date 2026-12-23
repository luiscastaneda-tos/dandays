'use client'

import NextLink from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Avatar } from '@/components/atoms/Avatar'
import { avatarToneFor } from '@/components/atoms/avatar-tone'
import { Button } from '@/components/atoms/Button'
import { Chip } from '@/components/atoms/Chip'
import { CheckIcon, ChevronLeftIcon, PhotoIcon, PlusIcon, StarIcon } from '@/components/atoms/icons'
import { Select } from '@/components/atoms/Select'
import { UnstyledButton } from '@/components/atoms/UnstyledButton'
import { ConfirmDialog } from '@/components/molecules/ConfirmDialog'
import { formatAddedDate, formatCalendarDateShort } from '@/lib/format-date'
import { initialsOf } from '@/lib/initials'
import { routes } from '@/lib/routes'
import { GalleryQuickCommentSheet } from '@/features/memories/components/GalleryQuickCommentSheet'
import { GalleryTileQuickActions } from '@/features/memories/components/GalleryTileQuickActions'
import { MediaLightbox } from '@/features/memories/components/MediaLightbox'
import { MediaTileContent } from '@/features/memories/components/MediaTileContent'
import { MediaUploadModal } from '@/features/memories/components/MediaUploadModal'
import { memoriesCopy } from '@/features/memories/copy'
import { useMediaGallery } from '@/features/memories/hooks/useMediaGallery'
import {
  filterMedia,
  groupMediaByUploader,
  orderedForViewer,
  type MediaFilter,
  type MediaGrouping,
} from '@/features/memories/media-gallery'
import type { MediaItem, MediaListData, MemoryDetail } from '@/features/memories/types'
import { useProfile } from '@/providers/ProfileProvider'

type GalleryDialog = null | 'upload' | 'delete'

type MemoryGalleryViewProps = {
  memory: MemoryDetail
  initialMedia: MediaListData
  activePhotoId: string | null
}

const groupingOptions: MediaGrouping[] = ['uploader', 'date']

export function MemoryGalleryView({ memory, initialMedia, activePhotoId }: MemoryGalleryViewProps) {
  const router = useRouter()
  const profile = useProfile()
  const { gallery } = memoriesCopy
  const [dialog, setDialog] = useState<GalleryDialog>(null)
  const galleryState = useMediaGallery({
    memoryId: memory.id,
    folderId: memory.folder.id,
    initial: initialMedia,
    onMutated: () => router.refresh(),
  })
  const { items, filter, grouping, selecting, selectedIds, busy, quickCommentTarget } = galleryState

  const isOwner = memory.viewer.role === 'owner'
  const galleryUrl = routes.memoryPhotos(memory.id)
  const { photos, videos, audios } = memory.counts
  const filters: { value: MediaFilter; label: string; count: number }[] = [
    { value: 'all', label: gallery.filterAll(photos + videos + audios), count: 1 },
    { value: 'photo', label: gallery.filterPhotos(photos), count: photos },
    { value: 'video', label: gallery.filterVideos(videos), count: videos },
    { value: 'audio', label: gallery.filterAudio(audios), count: audios },
  ]

  const visibleFilters = filters.filter((option) => option.count > 0)
  const activeFilter: MediaFilter = visibleFilters.some((option) => option.value === filter)
    ? filter
    : 'all'

  const visible = filterMedia(items, activeFilter)
  const groups = grouping === 'uploader' ? groupMediaByUploader(visible, profile.id) : null
  const ordered = orderedForViewer(groups, visible)
  const positionById = new Map(ordered.map((item, index) => [item.id, index + 1]))
  const selectedItems = ordered.filter((item) => selectedIds.includes(item.id))
  const canUseAsCover = selectedItems.length === 1 && selectedItems[0]?.kind === 'photo'
  const dateLabel = formatCalendarDateShort(memory.happenedAt) ?? formatAddedDate(memory.createdAt)

  function openLightbox(mediaId: string) {
    router.replace(`${galleryUrl}?foto=${mediaId}`, { scroll: false })
  }

  function closeLightbox() {
    router.replace(galleryUrl, { scroll: false })
  }

  function renderTile(item: MediaItem) {
    const position = positionById.get(item.id) ?? 0
    const isSelected = selectedIds.includes(item.id)
    const tileButton = (
      <UnstyledButton
        aria-label={
          selecting ? gallery.selectItem(position) : gallery.openItem(position, ordered.length)
        }
        aria-pressed={selecting ? isSelected : undefined}
        onClick={() => (selecting ? galleryState.toggleSelected(item.id) : openLightbox(item.id))}
        className={`relative block aspect-[4/3] w-full overflow-hidden rounded-2xl bg-canvas transition-shadow ${
          isSelected ? 'ring-3 ring-primary ring-offset-2 ring-offset-canvas' : ''
        }`}
      >
        <MediaTileContent item={item} />
        {item.isCover ? (
          <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-surface/90 px-2 py-0.5 text-[11px] font-medium text-ink">
            <StarIcon size={11} />
            {memoriesCopy.memoryDetail.coverBadge}
          </span>
        ) : null}
        {selecting ? (
          <span
            aria-hidden="true"
            className={`absolute top-2 right-2 flex size-6 items-center justify-center rounded-full border-2 ${
              isSelected
                ? 'border-primary bg-primary text-on-primary'
                : 'border-on-primary bg-ink/25 text-transparent'
            }`}
          >
            <CheckIcon size={14} />
          </span>
        ) : null}
      </UnstyledButton>
    )

    return (
      <li key={item.id}>
        {selecting ? (
          tileButton
        ) : (
          <GalleryTileQuickActions
            item={item}
            reacting={galleryState.reactingIds.includes(item.id)}
            frameClassName="aspect-[4/3]"
            onReact={(kind) => void galleryState.reactToTile(item, kind)}
            onOpenDesktopComments={() => galleryState.openQuickComment(item.id, 'desktop')}
            onOpenMobileSheet={() => galleryState.openQuickComment(item.id, 'mobile')}
          >
            {tileButton}
          </GalleryTileQuickActions>
        )}
      </li>
    )
  }

  function renderGrid(gridItems: readonly MediaItem[]) {
    return (
      <ul className="m-0 grid list-none grid-cols-2 gap-2.5 p-0 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
        {gridItems.map(renderTile)}
      </ul>
    )
  }

  const totalFiles = photos + videos + audios

  return (
    <div className="flex flex-1 flex-col gap-5 pb-24 md:pb-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <NextLink
            href={routes.memoryDetail(memory.id)}
            aria-label={gallery.back}
            className="flex size-11 shrink-0 items-center justify-center rounded-full border border-line-soft bg-surface text-ink transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <ChevronLeftIcon size={18} />
          </NextLink>
          <div className="min-w-0">
            <p className="m-0 truncate text-xs font-medium text-muted">
              {gallery.eyebrow(memory.title, dateLabel)}
            </p>
            <h1 className="m-0 font-serif text-[28px] leading-tight font-medium tracking-[-0.02em] text-ink sm:text-[34px]">
              {gallery.title}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isOwner && totalFiles > 0 ? (
            selecting ? (
              <Button variant="secondary" size="sm" onClick={galleryState.stopSelecting}>
                {gallery.cancelSelect}
              </Button>
            ) : (
              <Button variant="secondary" size="sm" onClick={galleryState.startSelecting}>
                <CheckIcon size={15} />
                {gallery.select}
              </Button>
            )
          ) : null}
          {memory.viewer.canUpload && !selecting ? (
            <Button size="sm" onClick={() => setDialog('upload')}>
              <PlusIcon size={16} />
              {memoriesCopy.memoryDetail.addPhotos}
            </Button>
          ) : null}
        </div>
      </header>

      {totalFiles === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-card border border-dashed border-line bg-surface px-6 py-12 text-center">
          <div className="flex size-11 items-center justify-center rounded-2xl bg-primary-soft text-primary">
            <PhotoIcon size={20} />
          </div>
          <p className="m-0 text-sm font-semibold text-ink">{gallery.emptyTitle}</p>
          <p className="m-0 text-xs text-muted">{gallery.emptyDescription}</p>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="group"
              aria-label={gallery.filtersLabel}
              className="flex flex-wrap gap-1 rounded-full border border-line-soft bg-surface p-1"
            >
              {visibleFilters.map((option) => (
                <Chip
                  key={option.value}
                  variant="subtle"
                  selected={activeFilter === option.value}
                  aria-pressed={activeFilter === option.value}
                  onClick={() => galleryState.setFilter(option.value)}
                >
                  {option.label}
                </Chip>
              ))}
            </div>

            <Select
              size="sm"
              shape="pill"
              aria-label={gallery.groupingLabel}
              value={grouping}
              onChange={(event) => {
                const next = groupingOptions.find((option) => option === event.target.value)
                if (next !== undefined) {
                  galleryState.setGrouping(next)
                }
              }}
            >
              <option value="uploader">{gallery.groupByUploader}</option>
              <option value="date">{gallery.groupByDate}</option>
            </Select>
          </div>

          {selecting ? (
            <div
              role="region"
              aria-label={gallery.select}
              className="sticky top-3 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line-soft bg-surface px-4 py-3 shadow-sm"
            >
              <span aria-live="polite" className="text-sm font-semibold text-ink">
                {selectedIds.length === 0
                  ? gallery.selectHint
                  : gallery.selectedCount(selectedIds.length)}
              </span>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={!canUseAsCover || busy !== null}
                  loading={busy === 'cover'}
                  onClick={() => void galleryState.setSelectedAsCover()}
                >
                  <StarIcon size={15} />
                  {gallery.useAsCover}
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  disabled={selectedIds.length === 0 || busy !== null}
                  onClick={() => setDialog('delete')}
                >
                  {gallery.deleteSelected}
                </Button>
              </div>
            </div>
          ) : null}

          {ordered.length === 0 ? (
            galleryState.hasMore ? null : (
              <div className="rounded-card border border-dashed border-line bg-surface px-6 py-10 text-center">
                <p className="m-0 text-sm font-semibold text-ink">{gallery.emptyFilterTitle}</p>
                <p className="m-0 mt-1 text-xs text-muted">{gallery.emptyFilterDescription}</p>
              </div>
            )
          ) : groups === null ? (
            renderGrid(ordered)
          ) : (
            <div className="flex flex-col gap-6">
              {groups.map((group) => (
                <section
                  key={group.userId}
                  aria-labelledby={`gallery-group-${group.userId}`}
                  className="flex flex-col gap-3"
                >
                  <h2
                    id={`gallery-group-${group.userId}`}
                    className="m-0 flex items-center gap-2 text-sm font-semibold text-ink"
                  >
                    <Avatar
                      src={group.avatarUrl}
                      alt=""
                      initials={initialsOf(group.displayName)}
                      tone={avatarToneFor(group.userId)}
                      size="xs"
                      className="size-6 text-[10px]"
                    />
                    {group.isViewer ? gallery.you : group.displayName}
                    <span className="font-normal text-muted">
                      {gallery.groupCount(group.items.length)}
                    </span>
                  </h2>
                  {renderGrid(group.items)}
                </section>
              ))}
            </div>
          )}

          {galleryState.hasMore ? (
            <Button
              variant="secondary"
              className="self-center"
              loading={galleryState.loadingMore}
              onClick={() => void galleryState.loadMore()}
            >
              {gallery.loadMore}
            </Button>
          ) : null}
        </>
      )}

      {dialog === 'upload' ? (
        <MediaUploadModal
          key={`upload-gallery-${memory.id}`}
          open
          memoryId={memory.id}
          folderId={memory.folder.id}
          memoryTitle={memory.title}
          onClose={() => setDialog(null)}
          onUploaded={() => router.refresh()}
        />
      ) : null}

      <ConfirmDialog
        open={dialog === 'delete'}
        title={gallery.deleteTitle(selectedIds.length)}
        description={gallery.deleteDescription}
        confirmLabel={gallery.deleteConfirm}
        cancelLabel={memoriesCopy.folderDialogs.cancel}
        closeLabel={memoriesCopy.folderDialogs.close}
        pending={busy === 'delete'}
        onConfirm={() => {
          void galleryState.deleteSelected().then(() => setDialog(null))
        }}
        onClose={() => setDialog(null)}
      />

      {quickCommentTarget !== null ? (
        <GalleryQuickCommentSheet
          memoryId={memory.id}
          item={quickCommentTarget.item}
          mode={quickCommentTarget.mode}
          reacting={galleryState.reactingIds.includes(quickCommentTarget.item.id)}
          onClose={galleryState.closeQuickComment}
          onOpenLightbox={openLightbox}
          onReact={(mediaId, kind) => {
            const target = items.find((entry) => entry.id === mediaId)
            if (target !== undefined) {
              void galleryState.reactToTile(target, kind)
            }
          }}
          onCommentAdded={(mediaId) => galleryState.adjustCommentCount(mediaId, 1)}
        />
      ) : null}

      <MediaLightbox
        items={ordered}
        activeMediaId={selecting ? null : activePhotoId}
        memoryId={memory.id}
        folderId={memory.folder.id}
        folderName={memory.breadcrumbs.at(-1)?.name ?? memory.folder.name ?? ''}
        isOwner={isOwner}
        onSelect={openLightbox}
        onClose={closeLightbox}
        onMutated={() => {
          galleryState.resetExtra()
          router.refresh()
        }}
        onLikeChange={galleryState.updateMediaLike}
      />
    </div>
  )
}
