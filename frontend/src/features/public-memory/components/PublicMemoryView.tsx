'use client'

import { useCallback, useEffect, useReducer } from 'react'
import { Avatar } from '@/components/atoms/Avatar'
import { CalendarIcon, MapPinIcon } from '@/components/atoms/icons'
import { getEmotionItem, type EmotionCatalogItem } from '@/lib/emotions'
import { formatCalendarDateShort } from '@/lib/format-date'
import { initialsOf } from '@/lib/initials'
import { routes } from '@/lib/routes'
import { loadPublicMemoryPageAction } from '@/features/public-memory/actions'
import { PublicMemoryFooter } from '@/features/public-memory/components/PublicMemoryFooter'
import { PublicMemoryGallery } from '@/features/public-memory/components/PublicMemoryGallery'
import { PublicMemoryHeader } from '@/features/public-memory/components/PublicMemoryHeader'
import {
  PublicMemoryLightbox,
  type IndexedPublicMediaItem,
} from '@/features/public-memory/components/PublicMemoryLightbox'
import { publicMemoryCopy } from '@/features/public-memory/copy'
import {
  createInitialPublicMemoryViewState,
  publicMemoryViewReducer,
} from '@/features/public-memory/hooks/publicMemory.reducer'
import type { PublicMemoryResponse } from '@/features/public-memory/types'

type PublicMemoryViewProps = {
  token: string
  initialData: PublicMemoryResponse
  initialPhotoId: string | null
}

function buildPhotoUrl(token: string, mediaId: string): string {
  return `${routes.publicMemory(token)}?foto=${encodeURIComponent(mediaId)}`
}

export function PublicMemoryView({ token, initialData, initialPhotoId }: PublicMemoryViewProps) {
  const [state, dispatch] = useReducer(
    publicMemoryViewReducer,
    { initialData, initialPhotoId },
    createInitialPublicMemoryViewState,
  )

  const { memory } = initialData
  const dateLabel = formatCalendarDateShort(memory.happenedAt)
  const placeLabel = memory.place !== null && memory.place.trim() !== '' ? memory.place : null
  const emotionItems = memory.emotions
    .map((slug) => getEmotionItem(slug))
    .filter((item): item is EmotionCatalogItem => item !== null)
  const hasMetadata = dateLabel !== null || placeLabel !== null || emotionItems.length > 0
  const description =
    memory.description !== null && memory.description.trim() !== '' ? memory.description : null

  const indexedItems: IndexedPublicMediaItem[] = []
  for (let pageIndex = 0; pageIndex < state.pages.length; pageIndex += 1) {
    const page = state.pages[pageIndex]
    if (page === undefined) {
      continue
    }
    for (const item of page.items) {
      indexedItems.push({ ...item, pageIndex })
    }
  }

  const visualItems = indexedItems.filter((item) => item.kind === 'photo' || item.kind === 'video')
  const audioItems = indexedItems.filter((item) => item.kind === 'audio')

  useEffect(() => {
    function handlePopState() {
      const nextFoto = new URLSearchParams(window.location.search).get('foto')
      dispatch({
        type: 'sync_lightbox',
        mediaId: nextFoto !== null && nextFoto.trim() !== '' ? nextFoto : null,
      })
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  const openLightbox = useCallback(
    (mediaId: string) => {
      const targetUrl = buildPhotoUrl(token, mediaId)
      if (state.activeMediaId === null) {
        window.history.pushState(null, '', targetUrl)
      } else {
        window.history.replaceState(null, '', targetUrl)
      }
      dispatch({ type: 'open_lightbox', mediaId })
    },
    [state.activeMediaId, token],
  )

  const closeLightbox = useCallback(() => {
    window.history.replaceState(null, '', routes.publicMemory(token))
    dispatch({ type: 'close_lightbox' })
  }, [token])

  const handleLoadMore = useCallback(() => {
    if (state.loadingMore || state.nextCursor === null) {
      return
    }
    const cursor = state.nextCursor
    dispatch({ type: 'load_more_start' })
    void loadPublicMemoryPageAction(token, cursor)
      .then((result) => {
        if (result.status !== 'ok') {
          dispatch({ type: 'load_more_error' })
          return
        }
        dispatch({ type: 'load_more_success', cursor, data: result.data })
      })
      .catch(() => {
        dispatch({ type: 'load_more_error' })
      })
  }, [state.loadingMore, state.nextCursor, token])

  const handleMediaError = useCallback(
    (mediaId: string, pageIndex: number, url: string) => {
      if (state.refreshedPages.includes(pageIndex)) {
        dispatch({ type: 'mark_media_failed', mediaId })
        return
      }
      if (state.refreshingPages.includes(pageIndex)) {
        dispatch({ type: 'queue_error_during_refresh', pageIndex, mediaId, url })
        return
      }
      const page = state.pages[pageIndex]
      if (page === undefined) {
        dispatch({ type: 'mark_media_failed', mediaId })
        return
      }
      dispatch({ type: 'refresh_page_start', pageIndex, mediaId, url })
      void loadPublicMemoryPageAction(token, page.cursor)
        .then((result) => {
          if (result.status !== 'ok') {
            dispatch({ type: 'refresh_page_error', pageIndex })
            return
          }
          dispatch({
            type: 'refresh_page_success',
            pageIndex,
            items: result.data.media.items,
          })
        })
        .catch(() => {
          dispatch({ type: 'refresh_page_error', pageIndex })
        })
    },
    [state.pages, state.refreshedPages, state.refreshingPages, token],
  )

  return (
    <div className="flex min-h-dvh flex-col bg-surface text-ink">
      <PublicMemoryHeader />

      <main className="mx-auto flex w-full max-w-[1040px] flex-1 flex-col gap-6 px-5 py-8 sm:px-8 sm:py-10">
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-2.5">
            <Avatar
              src={null}
              alt=""
              initials={initialsOf(memory.sharedBy.displayName)}
              tone="lilac"
              size="xs"
            />
            <p className="m-0 text-sm text-ink-soft">
              <strong className="font-semibold text-ink">{memory.sharedBy.displayName}</strong>{' '}
              {publicMemoryCopy.sharedBy.action}
            </p>
          </div>

          <h1 className="m-0 font-serif text-[34px] leading-[1.12] font-medium tracking-[-0.02em] text-ink sm:text-[52px]">
            {memory.title}
          </h1>

          {hasMetadata ? (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
              {dateLabel !== null ? (
                <span className="inline-flex items-center gap-1.5">
                  <CalendarIcon size={15} />
                  <span>{dateLabel}</span>
                </span>
              ) : null}

              {placeLabel !== null ? (
                <span className="inline-flex items-center gap-1.5">
                  <MapPinIcon size={15} />
                  <span>{placeLabel}</span>
                </span>
              ) : null}

              {emotionItems.length > 0 ? (
                <span className="inline-flex flex-wrap items-center gap-1.5">
                  {emotionItems.map((item) => (
                    <span
                      key={item.slug}
                      title={item.description}
                      className="inline-flex items-center rounded-full border border-line-soft bg-canvas/70 px-3 py-1 text-xs font-medium text-ink"
                    >
                      {item.label}
                    </span>
                  ))}
                </span>
              ) : null}
            </div>
          ) : null}

          {description !== null ? (
            <p className="m-0 max-w-[720px] text-base leading-relaxed whitespace-pre-line text-ink-soft">
              {description}
            </p>
          ) : null}
        </div>

        <PublicMemoryGallery
          visualItems={visualItems}
          audioItems={audioItems}
          total={state.total}
          loadedCount={indexedItems.length}
          nextCursor={state.nextCursor}
          loadingMore={state.loadingMore}
          loadMoreError={state.loadMoreError}
          failedMediaIds={state.failedMediaIds}
          onOpenLightbox={openLightbox}
          onLoadMore={handleLoadMore}
          onMediaError={handleMediaError}
        />
      </main>

      <PublicMemoryFooter />

      <PublicMemoryLightbox
        items={visualItems}
        activeMediaId={state.activeMediaId}
        failedMediaIds={state.failedMediaIds}
        onSelect={openLightbox}
        onClose={closeLightbox}
        onMediaError={handleMediaError}
      />
    </div>
  )
}
