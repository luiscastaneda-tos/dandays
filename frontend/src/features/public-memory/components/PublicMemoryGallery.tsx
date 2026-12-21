'use client'

import Image from 'next/image'
import { Button } from '@/components/atoms/Button'
import { MicIcon, PhotoIcon, PlayOverlayIcon, VideoIcon } from '@/components/atoms/icons'
import { UnstyledButton } from '@/components/atoms/UnstyledButton'
import type { IndexedPublicMediaItem } from '@/features/public-memory/components/PublicMemoryLightbox'
import { publicMemoryCopy } from '@/features/public-memory/copy'

type PublicMemoryGalleryProps = {
  visualItems: readonly IndexedPublicMediaItem[]
  audioItems: readonly IndexedPublicMediaItem[]
  total: number
  loadedCount: number
  nextCursor: string | null
  loadingMore: boolean
  loadMoreError: boolean
  failedMediaIds: readonly string[]
  onOpenLightbox: (mediaId: string) => void
  onLoadMore: () => void
  onMediaError: (mediaId: string, pageIndex: number, url: string) => void
}

const { gallery } = publicMemoryCopy

export function PublicMemoryGallery({
  visualItems,
  audioItems,
  total,
  loadedCount,
  nextCursor,
  loadingMore,
  loadMoreError,
  failedMediaIds,
  onOpenLightbox,
  onLoadMore,
  onMediaError,
}: PublicMemoryGalleryProps) {
  const isEmpty = total === 0 && visualItems.length === 0 && audioItems.length === 0
  const remaining = Math.max(0, total - loadedCount)

  if (isEmpty) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-card border border-dashed border-line bg-canvas/55 px-6 py-12 text-center">
        <div className="flex size-12 items-center justify-center rounded-2xl bg-primary-soft text-primary">
          <PhotoIcon size={22} />
        </div>
        <div className="flex flex-col gap-1">
          <p className="m-0 text-base font-semibold text-ink">{gallery.emptyTitle}</p>
          <p className="m-0 text-sm text-muted">{gallery.emptyDescription}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-8">
      {visualItems.length > 0 ? (
        <ul className="m-0 grid list-none grid-cols-2 gap-2.5 p-0 sm:grid-cols-4 sm:gap-3">
          {visualItems.map((item, index) => {
            const isFirst = index === 0
            const isFailed = failedMediaIds.includes(item.id)
            const spanClass = isFirst
              ? visualItems.length === 1
                ? 'col-span-2 aspect-[16/10] sm:col-span-4'
                : 'col-span-2 aspect-[4/3] sm:col-span-2 sm:row-span-2 sm:aspect-auto sm:min-h-[320px]'
              : 'aspect-square'
            const buttonLabel =
              item.kind === 'video'
                ? gallery.openVideo(index + 1, visualItems.length)
                : gallery.openPhoto(index + 1, visualItems.length)

            return (
              <li key={item.id} className={spanClass}>
                <UnstyledButton
                  aria-label={buttonLabel}
                  onClick={() => onOpenLightbox(item.id)}
                  className="group relative block h-full w-full overflow-hidden rounded-2xl bg-canvas"
                >
                  {isFailed ? (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-line-soft text-muted">
                      {item.kind === 'video' ? <VideoIcon size={24} /> : <PhotoIcon size={24} />}
                      <span className="sr-only">{gallery.mediaUnavailable}</span>
                    </div>
                  ) : item.kind === 'photo' ? (
                    <Image
                      key={`${item.id}-${item.url}`}
                      src={item.url}
                      alt={gallery.photoAlt(index + 1, visualItems.length)}
                      fill
                      unoptimized
                      className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                      onError={() => onMediaError(item.id, item.pageIndex, item.url)}
                    />
                  ) : (
                    <>
                      <video
                        key={`${item.id}-${item.url}`}
                        src={item.url}
                        preload="metadata"
                        muted
                        playsInline
                        aria-label={gallery.videoAlt(index + 1, visualItems.length)}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                        onError={() => onMediaError(item.id, item.pageIndex, item.url)}
                      />
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 flex items-center justify-center bg-ink/20 transition-colors group-hover:bg-ink/30"
                      >
                        <span className="flex size-12 items-center justify-center rounded-full bg-ink/75 text-on-primary shadow-md">
                          <PlayOverlayIcon />
                        </span>
                      </span>
                      <span className="pointer-events-none absolute right-2.5 bottom-2.5 rounded-full bg-ink/70 px-2.5 py-0.5 text-[11px] font-medium text-on-primary">
                        {gallery.videoBadge}
                      </span>
                    </>
                  )}
                </UnstyledButton>
              </li>
            )
          })}
        </ul>
      ) : null}

      {audioItems.length > 0 ? (
        <section aria-labelledby="public-memory-audios-title" className="flex flex-col gap-3">
          <h2 id="public-memory-audios-title" className="m-0 text-sm font-semibold text-ink">
            {gallery.audioSectionTitle}
          </h2>
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {audioItems.map((item, index) => {
              const label = gallery.audioLabel(index + 1)
              const isFailed = failedMediaIds.includes(item.id)
              return (
                <li
                  key={item.id}
                  className="flex flex-col gap-2.5 rounded-2xl border border-line-soft bg-canvas/55 p-4 sm:flex-row sm:items-center sm:gap-4"
                >
                  <div className="flex items-center gap-2.5 text-sm font-medium text-ink">
                    <span
                      aria-hidden="true"
                      className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary"
                    >
                      <MicIcon size={18} />
                    </span>
                    <span>{label}</span>
                  </div>
                  {isFailed ? (
                    <p className="m-0 text-sm text-muted">{gallery.mediaUnavailable}</p>
                  ) : (
                    <audio
                      key={`${item.id}-${item.url}`}
                      controls
                      preload="none"
                      src={item.url}
                      aria-label={label}
                      className="w-full sm:flex-1"
                      onError={() => onMediaError(item.id, item.pageIndex, item.url)}
                    />
                  )}
                </li>
              )
            })}
          </ul>
        </section>
      ) : null}

      {nextCursor !== null ? (
        <div className="flex flex-col items-center gap-2">
          {loadMoreError ? (
            <p role="status" className="m-0 text-sm text-danger">
              {gallery.loadMoreError}
            </p>
          ) : null}
          <Button variant="secondary" loading={loadingMore} onClick={onLoadMore}>
            {remaining > 0 ? gallery.loadMore(remaining) : gallery.loadMoreFallback}
          </Button>
        </div>
      ) : null}
    </div>
  )
}
