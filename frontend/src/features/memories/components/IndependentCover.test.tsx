import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { memoriesCopy } from '@/features/memories/copy'
import type { CoverMedia, MediaItem, MemoryDetail } from '@/features/memories/types'
import { ToastProvider } from '@/providers/ToastProvider'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}))

vi.mock('@/providers/ProfileProvider', () => ({
  useProfile: () => ({
    id: 'user-1',
    displayName: 'Ana Pérez',
    avatarUrl: null,
  }),
}))

vi.mock('@/features/memories/actions', () => ({
  deleteMediaAction: vi.fn(),
  deleteMemoryAction: vi.fn(),
  requestMemoryCoverUploadUrlAction: vi.fn(),
  setFolderCoverAction: vi.fn(),
  setMemoryCoverAction: vi.fn(),
}))

vi.mock('@/features/memories/social-actions', () => ({
  createCommentAction: vi.fn(),
  deleteCommentAction: vi.fn(),
  listCommentsAction: vi
    .fn()
    .mockResolvedValue({ ok: true, data: { items: [], nextCursor: null } }),
  listLikesAction: vi.fn(),
  setMediaReactionAction: vi.fn(),
  setMemoryReactionAction: vi.fn(),
}))

import { MemoryCoverModal } from '@/features/memories/components/MemoryCoverModal'
import { MemoryDetailView } from '@/features/memories/components/MemoryDetailView'

const independentCover: CoverMedia = {
  mediaId: null,
  url: 'https://example.com/custom-cover.jpg',
  isAuto: false,
}

const sampleMedia: MediaItem = {
  id: 'media-1',
  kind: 'photo',
  url: 'https://example.com/gallery-1.jpg',
  uploadedBy: { userId: 'user-1', displayName: 'Ana Pérez', avatarUrl: null },
  isCover: false,
  counts: { comments: 0, likes: 0 },
  likedByMe: false,
  myReaction: null,
  reactionCounts: { like: 0, love: 0, haha: 0, sad: 0, wow: 0 },
  canDelete: true,
  createdAt: '2026-12-20T12:00:00Z',
}

const baseMemory: MemoryDetail = {
  id: 'mem-1',
  title: 'Viaje al mar',
  description: null,
  happenedAt: null,
  place: null,
  emotions: [],
  folder: { id: 'folder-1', name: 'Familia' },
  breadcrumbs: [{ id: 'folder-1', name: 'Familia' }],
  owner: { userId: 'user-1', displayName: 'Ana Pérez', username: 'ana', avatarUrl: null },
  cover: independentCover,
  mentions: [],
  counts: { photos: 1, videos: 0, audios: 0, comments: 0, likes: 0 },
  likes: {
    likedByMe: false,
    myReaction: null,
    reactionCounts: { like: 0, love: 0, haha: 0, sad: 0, wow: 0 },
    preview: [],
  },
  contributions: [],
  storageBytes: null,
  access: null,
  viewer: {
    role: 'owner',
    canEdit: true,
    canShare: true,
    canUpload: true,
    canDeleteMedia: true,
    canMention: true,
  },
  createdAt: '2026-12-20T12:00:00Z',
  updatedAt: '2026-12-20T12:00:00Z',
}

describe('independent cover display & modal preview', () => {
  it('renders independent cover banner above gallery in MemoryDetailView without mixing into mediaItems', () => {
    render(
      <ToastProvider dismissLabel="Cerrar aviso" regionLabel="Avisos">
        <MemoryDetailView
          memory={baseMemory}
          mediaItems={[sampleMedia]}
          folderOptions={[]}
          initialPhotoId={null}
        />
      </ToastProvider>,
    )

    const coverImg = screen.getByRole('img', { name: 'Viaje al mar' })
    expect(coverImg).toHaveAttribute('src', independentCover.url)
    expect(screen.getByText(memoriesCopy.memoryDetail.coverBadge)).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: memoriesCopy.memoryDetail.openPhoto(1, 1) }),
    ).toBeInTheDocument()
  })

  it('shows a preview thumbnail of the active independent cover in MemoryCoverModal', () => {
    render(
      <ToastProvider dismissLabel="Cerrar aviso" regionLabel="Avisos">
        <MemoryCoverModal
          open
          memoryId="mem-1"
          folderId="folder-1"
          currentCover={independentCover}
          photos={[sampleMedia]}
          onClose={vi.fn()}
          onUpdated={vi.fn()}
        />
      </ToastProvider>,
    )

    const previewImg = screen.getByRole('img', { name: memoriesCopy.memoryDetail.coverBadge })
    expect(previewImg).toHaveAttribute('src', independentCover.url)
    expect(screen.getByLabelText(memoriesCopy.folderDialogs.coverSelectedBadge)).toBeInTheDocument()
  })
})
