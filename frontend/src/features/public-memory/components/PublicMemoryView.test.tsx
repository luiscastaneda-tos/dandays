import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from '@/lib/routes'
import type { PublicMemoryResponse } from '@/features/public-memory/types'

const { loadPublicMemoryPageActionMock } = vi.hoisted(() => ({
  loadPublicMemoryPageActionMock: vi.fn(),
}))

vi.mock('@/features/public-memory/actions', () => ({
  loadPublicMemoryPageAction: (...args: unknown[]) => loadPublicMemoryPageActionMock(...args),
}))

import { PublicMemoryView } from '@/features/public-memory/components/PublicMemoryView'
import { publicMemoryCopy } from '@/features/public-memory/copy'

const TOKEN = 'k7Qm2xPa9RfT4wLb8nZc3v'

const FULL_MEMORY_DATA: PublicMemoryResponse = {
  memory: {
    title: 'Los 60 de mamá',
    happenedAt: '2025-12-14',
    place: 'Casa de la abuela, Toluca',
    emotions: ['alegria', 'gratitud'],
    description: 'Le organizamos la comida sorpresa.\nTodos cantamos juntos.',
    sharedBy: {
      displayName: 'Ana Ruiz',
    },
  },
  media: {
    items: [
      {
        id: 'media-photo-1',
        kind: 'photo',
        url: 'https://storage.test/photo-1.webp',
        expiresAt: '2026-12-21T15:10:00Z',
      },
      {
        id: 'media-video-1',
        kind: 'video',
        url: 'https://storage.test/video-1.mp4',
        expiresAt: '2026-12-21T15:10:00Z',
      },
      {
        id: 'media-audio-1',
        kind: 'audio',
        url: 'https://storage.test/audio-1.mp3',
        expiresAt: '2026-12-21T15:10:00Z',
      },
    ],
    total: 3,
    nextCursor: null,
  },
}

describe('PublicMemoryView', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    window.history.replaceState(null, '', routes.publicMemory(TOKEN))
  })

  it('renders memory details, photos, videos, audios, and auth/signup links', () => {
    render(<PublicMemoryView token={TOKEN} initialData={FULL_MEMORY_DATA} initialPhotoId={null} />)

    expect(screen.getByText('AR')).toBeInTheDocument()
    expect(screen.getByText('Ana Ruiz')).toBeInTheDocument()
    expect(screen.getByText(publicMemoryCopy.sharedBy.action)).toBeInTheDocument()

    expect(screen.getByRole('heading', { level: 1, name: 'Los 60 de mamá' })).toBeInTheDocument()
    expect(screen.getByText('14 dic 2025')).toBeInTheDocument()
    expect(screen.getByText('Casa de la abuela, Toluca')).toBeInTheDocument()
    expect(screen.getByText('Alegría')).toBeInTheDocument()
    expect(screen.getByText('Gratitud')).toBeInTheDocument()
    expect(screen.getByText(/Le organizamos la comida sorpresa\./)).toBeInTheDocument()

    const photo = screen.getByRole('img', { name: 'Foto 1 de 2' })
    expect(photo).toHaveAttribute('src', 'https://storage.test/photo-1.webp')

    const videoButton = screen.getByRole('button', { name: 'Reproducir video 2 de 2' })
    expect(videoButton).toBeInTheDocument()
    const videoEl = videoButton.querySelector('video')
    expect(videoEl).not.toBeNull()
    expect(videoEl).toHaveAttribute('src', 'https://storage.test/video-1.mp4')

    expect(
      screen.getByRole('heading', { level: 2, name: publicMemoryCopy.gallery.audioSectionTitle }),
    ).toBeInTheDocument()
    const audioEl = screen.getByLabelText('Audio 1')
    expect(audioEl.tagName).toBe('AUDIO')
    expect(audioEl).toHaveAttribute('src', 'https://storage.test/audio-1.mp3')
    expect(audioEl).toHaveAttribute('preload', 'none')
    expect(audioEl).toHaveAttribute('controls')

    expect(screen.getByRole('link', { name: publicMemoryCopy.header.login })).toHaveAttribute(
      'href',
      routes.login,
    )
    expect(screen.getByRole('link', { name: publicMemoryCopy.footer.signupCta })).toHaveAttribute(
      'href',
      routes.signup,
    )

    for (const label of publicMemoryCopy.footer.pendingLinks) {
      const pending = screen.getByText(label)
      expect(pending.tagName).toBe('SPAN')
    }
  })

  it('renders empty state when media.total is 0 and omits empty metadata', () => {
    const emptyMemory: PublicMemoryResponse = {
      memory: {
        title: 'Recuerdo sin fotos',
        happenedAt: null,
        place: null,
        emotions: [],
        description: null,
        sharedBy: { displayName: 'Carlos' },
      },
      media: {
        items: [],
        total: 0,
        nextCursor: null,
      },
    }

    render(<PublicMemoryView token={TOKEN} initialData={emptyMemory} initialPhotoId={null} />)

    expect(
      screen.getByRole('heading', { level: 1, name: 'Recuerdo sin fotos' }),
    ).toBeInTheDocument()
    expect(screen.getByText(publicMemoryCopy.gallery.emptyTitle)).toBeInTheDocument()
    expect(screen.getByText(publicMemoryCopy.gallery.emptyDescription)).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 2 })).not.toBeInTheDocument()
  })

  it('opens read-only lightbox with keyboard navigation and ?foto= URL sync', () => {
    render(<PublicMemoryView token={TOKEN} initialData={FULL_MEMORY_DATA} initialPhotoId={null} />)

    fireEvent.click(screen.getByRole('button', { name: 'Abrir foto 1 de 2' }))

    expect(screen.getByRole('dialog', { name: publicMemoryCopy.lightbox.ariaLabel })).toBeVisible()
    expect(window.location.search).toBe('?foto=media-photo-1')
    expect(screen.getByText('1 de 2')).toBeInTheDocument()

    fireEvent.keyDown(window, { key: 'ArrowRight' })
    expect(window.location.search).toBe('?foto=media-video-1')
    expect(screen.getByText('2 de 2')).toBeInTheDocument()

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(window.location.search).toBe('')
  })

  it('loads additional media items when clicking the pagination button', async () => {
    const paginatedData: PublicMemoryResponse = {
      ...FULL_MEMORY_DATA,
      media: {
        items: [FULL_MEMORY_DATA.media.items[0]!],
        total: 2,
        nextCursor: 'cursor-page-2',
      },
    }

    loadPublicMemoryPageActionMock.mockResolvedValueOnce({
      status: 'ok',
      data: {
        ...FULL_MEMORY_DATA,
        media: {
          items: [
            {
              id: 'media-photo-2',
              kind: 'photo',
              url: 'https://storage.test/photo-2.webp',
              expiresAt: '2026-12-21T15:10:00Z',
            },
          ],
          total: 2,
          nextCursor: null,
        },
      },
    })

    render(<PublicMemoryView token={TOKEN} initialData={paginatedData} initialPhotoId={null} />)

    const loadMoreBtn = screen.getByRole('button', { name: 'Mostrar 1 más' })
    fireEvent.click(loadMoreBtn)

    await waitFor(() => {
      expect(screen.getByRole('img', { name: 'Foto 2 de 2' })).toHaveAttribute(
        'src',
        'https://storage.test/photo-2.webp',
      )
    })

    expect(loadPublicMemoryPageActionMock).toHaveBeenCalledWith(TOKEN, 'cursor-page-2')
    expect(screen.queryByRole('button', { name: /Mostrar/ })).not.toBeInTheDocument()
  })

  it('refreshes signed URLs once on media error and falls back if it fails again', async () => {
    loadPublicMemoryPageActionMock.mockResolvedValueOnce({
      status: 'ok',
      data: {
        ...FULL_MEMORY_DATA,
        media: {
          ...FULL_MEMORY_DATA.media,
          items: [
            {
              id: 'media-photo-1',
              kind: 'photo',
              url: 'https://storage.test/photo-1-refreshed.webp',
              expiresAt: '2026-12-21T15:20:00Z',
            },
            FULL_MEMORY_DATA.media.items[1]!,
            FULL_MEMORY_DATA.media.items[2]!,
          ],
        },
      },
    })

    render(<PublicMemoryView token={TOKEN} initialData={FULL_MEMORY_DATA} initialPhotoId={null} />)

    const firstPhoto = screen.getByRole('img', { name: 'Foto 1 de 2' })
    fireEvent.error(firstPhoto)

    await waitFor(() => {
      expect(screen.getByRole('img', { name: 'Foto 1 de 2' })).toHaveAttribute(
        'src',
        'https://storage.test/photo-1-refreshed.webp',
      )
    })

    expect(loadPublicMemoryPageActionMock).toHaveBeenCalledTimes(1)
    expect(loadPublicMemoryPageActionMock).toHaveBeenCalledWith(TOKEN, undefined)

    fireEvent.error(screen.getByRole('img', { name: 'Foto 1 de 2' }))

    await waitFor(() => {
      expect(screen.queryByRole('img', { name: 'Foto 1 de 2' })).not.toBeInTheDocument()
    })

    expect(screen.getByText(publicMemoryCopy.gallery.mediaUnavailable)).toBeInTheDocument()
    expect(loadPublicMemoryPageActionMock).toHaveBeenCalledTimes(1)
  })
})
