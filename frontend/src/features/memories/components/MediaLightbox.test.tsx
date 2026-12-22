import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { success } from '@/lib/action-result'
import { memoriesCopy } from '@/features/memories/copy'
import type { MediaItem } from '@/features/memories/types'
import { ToastProvider } from '@/providers/ToastProvider'

const { setMediaReactionActionMock, listCommentsActionMock } = vi.hoisted(() => ({
  setMediaReactionActionMock: vi.fn(),
  listCommentsActionMock: vi.fn(),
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
  listMemoryMediaPageAction: vi.fn(),
  setFolderCoverAction: vi.fn(),
  setMemoryCoverAction: vi.fn(),
}))

vi.mock('@/features/memories/social-actions', () => ({
  createCommentAction: vi.fn(),
  deleteCommentAction: vi.fn(),
  listCommentsAction: listCommentsActionMock,
  listLikesAction: vi.fn(),
  setMediaReactionAction: setMediaReactionActionMock,
  setMemoryReactionAction: vi.fn(),
}))

import { MediaLightbox } from '@/features/memories/components/MediaLightbox'
import { useMediaGallery } from '@/features/memories/hooks/useMediaGallery'

const media1: MediaItem = {
  id: 'media-1',
  kind: 'photo',
  url: 'https://example.com/1.jpg',
  uploadedBy: { userId: 'user-1', displayName: 'Ana Pérez', avatarUrl: null },
  isCover: false,
  counts: { comments: 0, likes: 2 },
  likedByMe: true,
  myReaction: 'wow',
  reactionCounts: { like: 1, love: 0, haha: 0, sad: 0, wow: 1 },
  canDelete: true,
  createdAt: '2026-12-20T12:00:00Z',
}

const media2: MediaItem = {
  id: 'media-2',
  kind: 'photo',
  url: 'https://example.com/2.jpg',
  uploadedBy: { userId: 'user-1', displayName: 'Ana Pérez', avatarUrl: null },
  isCover: false,
  counts: { comments: 0, likes: 0 },
  likedByMe: false,
  myReaction: null,
  reactionCounts: { like: 0, love: 0, haha: 0, sad: 0, wow: 0 },
  canDelete: true,
  createdAt: '2026-12-20T12:05:00Z',
}

function GalleryLightboxHarness() {
  const [activeId, setActiveId] = useState<string>('media-1')
  const gallery = useMediaGallery({
    memoryId: 'mem-1',
    folderId: 'folder-1',
    initial: { items: [media1, media2], nextCursor: null },
    onMutated: vi.fn(),
  })

  return (
    <MediaLightbox
      items={gallery.items}
      activeMediaId={activeId}
      memoryId="mem-1"
      folderId="folder-1"
      folderName="Familia"
      isOwner
      onSelect={setActiveId}
      onClose={vi.fn()}
      onMutated={vi.fn()}
      onLikeChange={gallery.updateMediaLike}
    />
  )
}

describe('MediaLightbox reaction state & persistence', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    listCommentsActionMock.mockResolvedValue(success({ items: [], nextCursor: null }))
  })

  it('shows initial myReaction/reactionCounts and persists reaction updates across slide switches', async () => {
    const user = userEvent.setup()
    setMediaReactionActionMock.mockResolvedValueOnce(
      success({
        likeCount: 2,
        likedByMe: true,
        myReaction: 'love',
        reactionCounts: { like: 1, love: 1, haha: 0, sad: 0, wow: 0 },
      }),
    )

    render(
      <ToastProvider dismissLabel="Cerrar aviso" regionLabel="Avisos">
        <GalleryLightboxHarness />
      </ToastProvider>,
    )

    await waitFor(() => {
      expect(listCommentsActionMock).toHaveBeenCalled()
    })

    expect(screen.getByRole('button', { name: /Me asombra/ })).toBeInTheDocument()
    expect(screen.getByLabelText(memoriesCopy.likes.whoLikedButton(2))).toHaveTextContent('👍1😮1')

    await user.click(screen.getByRole('button', { name: /Me asombra/ }))
    await user.click(screen.getByRole('button', { name: memoriesCopy.likes.reactions.love.label }))

    await waitFor(() => {
      expect(setMediaReactionActionMock).toHaveBeenCalledWith('media-1', 'mem-1', 'love')
    })
    expect(screen.getByRole('button', { name: /Me encanta/ })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: memoriesCopy.lightbox.next }))
    expect(screen.getByRole('button', { name: memoriesCopy.likes.reactLabel })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: memoriesCopy.lightbox.previous }))
    expect(screen.getByRole('button', { name: /Me encanta/ })).toBeInTheDocument()
    expect(screen.getByLabelText(memoriesCopy.likes.whoLikedButton(2))).toHaveTextContent('👍1❤️1')
  })
})
