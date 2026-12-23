import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { failure, success } from '@/lib/action-result'
import { routes } from '@/lib/routes'
import { memoriesCopy } from '@/features/memories/copy'
import type { MediaItem, MemoryDetail } from '@/features/memories/types'
import { ToastProvider } from '@/providers/ToastProvider'

const {
  replaceMock,
  refreshMock,
  setMediaReactionActionMock,
  listCommentsActionMock,
  createCommentActionMock,
} = vi.hoisted(() => ({
  replaceMock: vi.fn(),
  refreshMock: vi.fn(),
  setMediaReactionActionMock: vi.fn(),
  listCommentsActionMock: vi.fn(),
  createCommentActionMock: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: replaceMock, refresh: refreshMock }),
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
  createCommentAction: createCommentActionMock,
  deleteCommentAction: vi.fn(),
  listCommentsAction: listCommentsActionMock,
  listLikesAction: vi.fn(),
  setMediaReactionAction: setMediaReactionActionMock,
  setMemoryReactionAction: vi.fn(),
}))

import { MemoryGalleryView } from '@/features/memories/components/MemoryGalleryView'

const media1: MediaItem = {
  id: 'media-1',
  kind: 'photo',
  url: 'https://example.com/1.jpg',
  uploadedBy: { userId: 'user-1', displayName: 'Ana Pérez', avatarUrl: null },
  isCover: false,
  counts: { comments: 1, likes: 5 },
  likedByMe: false,
  myReaction: null,
  reactionCounts: { like: 1, love: 3, haha: 1, sad: 0, wow: 0 },
  canDelete: true,
  createdAt: '2026-12-20T12:00:00Z',
}

const baseMemory: MemoryDetail = {
  id: 'mem-1',
  title: 'Tarde en el parque',
  description: null,
  happenedAt: null,
  place: null,
  emotions: [],
  folder: { id: 'folder-1', name: 'Familia' },
  breadcrumbs: [{ id: 'folder-1', name: 'Familia' }],
  owner: { userId: 'user-1', displayName: 'Ana Pérez', username: 'ana', avatarUrl: null },
  cover: null,
  mentions: [],
  counts: { photos: 1, videos: 0, audios: 0, comments: 1, likes: 0 },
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

function renderGallery(items: MediaItem[] = [media1]) {
  return render(
    <ToastProvider dismissLabel="Cerrar aviso" regionLabel="Avisos">
      <MemoryGalleryView
        memory={baseMemory}
        initialMedia={{ items, nextCursor: null }}
        activePhotoId={null}
      />
    </ToastProvider>,
  )
}

describe('MemoryGalleryView quick reactions & quick comments', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    listCommentsActionMock.mockResolvedValue(success({ items: [], nextCursor: null }))
  })

  it('reacts inline optimistically on a gallery tile and reverts with error toast on failure', async () => {
    const user = userEvent.setup()
    let resolveReaction: (value: ReturnType<typeof failure>) => void = () => {}
    setMediaReactionActionMock.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveReaction = resolve
      }),
    )

    renderGallery()

    const quickBar = screen.getByRole('group', {
      name: memoriesCopy.memoryDetail.tileQuickActionsAria,
    })
    await user.click(
      within(quickBar).getByRole('button', { name: memoriesCopy.likes.reactions.wow.label }),
    )

    expect(
      screen.getByRole('button', {
        name: memoriesCopy.memoryDetail.tileMobilePillAria(6, 1),
      }),
    ).toBeInTheDocument()

    resolveReaction(failure('Error'))

    await waitFor(() => {
      expect(screen.getByText(memoriesCopy.toasts.likeFailed)).toBeInTheDocument()
    })
    expect(
      screen.getByRole('button', {
        name: memoriesCopy.memoryDetail.tileMobilePillAria(5, 1),
      }),
    ).toBeInTheDocument()
  })

  it('opens quick comment modal, posts a comment, updates tile count, and opens photo in lightbox', async () => {
    const user = userEvent.setup()
    listCommentsActionMock.mockResolvedValueOnce(
      success({
        items: [
          {
            id: 'c-1',
            body: 'Qué bonita foto',
            author: { userId: 'u-2', displayName: 'Sofía Mora', avatarUrl: null },
            media: { id: 'media-1', thumbUrl: null },
            canDelete: false,
            createdAt: '2026-12-20T12:00:00Z',
          },
        ],
        nextCursor: null,
      }),
    )
    createCommentActionMock.mockResolvedValueOnce(
      success({
        id: 'c-2',
        body: 'Increíble tarde',
        author: { userId: 'user-1', displayName: 'Ana Pérez', avatarUrl: null },
        media: { id: 'media-1', thumbUrl: null },
        canDelete: true,
        createdAt: '2026-12-20T12:05:00Z',
      }),
    )

    renderGallery()

    await user.click(
      screen.getByRole('button', {
        name: memoriesCopy.memoryDetail.tileQuickCommentAria(1),
      }),
    )

    await waitFor(() => {
      expect(listCommentsActionMock).toHaveBeenCalledWith('mem-1', {
        mediaId: 'media-1',
        limit: 2,
      })
    })
    const dialog = screen.getByRole('dialog', {
      name: memoriesCopy.memoryDetail.quickCommentsTitle,
    })
    expect(within(dialog).getByText('Qué bonita foto')).toBeInTheDocument()

    await user.type(
      within(dialog).getByRole('textbox', { name: memoriesCopy.comments.placeholder }),
      'Increíble tarde',
    )
    await user.click(within(dialog).getByRole('button', { name: memoriesCopy.comments.send }))

    await waitFor(() => {
      expect(createCommentActionMock).toHaveBeenCalledWith('mem-1', {
        body: 'Increíble tarde',
        mediaId: 'media-1',
      })
    })
    expect(within(dialog).getByText('Increíble tarde')).toBeInTheDocument()
    expect(
      screen.getByRole('button', {
        name: memoriesCopy.memoryDetail.tileMobilePillAria(5, 2),
      }),
    ).toBeInTheDocument()

    await user.click(
      within(dialog).getByRole('button', { name: memoriesCopy.memoryDetail.openPhotoButton }),
    )
    expect(replaceMock).toHaveBeenCalledWith(`${routes.memoryPhotos('mem-1')}?foto=media-1`, {
      scroll: false,
    })
  })

  it('hides quick actions while multi-select mode is active and restores them on cancel', async () => {
    const user = userEvent.setup()

    renderGallery()

    expect(
      screen.getByRole('group', { name: memoriesCopy.memoryDetail.tileQuickActionsAria }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: memoriesCopy.memoryDetail.tileMobilePillAria(5, 1) }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: memoriesCopy.gallery.select }))

    expect(
      screen.queryByRole('group', { name: memoriesCopy.memoryDetail.tileQuickActionsAria }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: memoriesCopy.memoryDetail.tileMobilePillAria(5, 1) }),
    ).not.toBeInTheDocument()

    const selectTileButton = screen.getByRole('button', {
      name: memoriesCopy.gallery.selectItem(1),
    })
    await user.click(selectTileButton)
    expect(selectTileButton).toHaveAttribute('aria-pressed', 'true')
    expect(replaceMock).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: memoriesCopy.gallery.cancelSelect }))
    expect(
      screen.getByRole('group', { name: memoriesCopy.memoryDetail.tileQuickActionsAria }),
    ).toBeInTheDocument()
  })
})
