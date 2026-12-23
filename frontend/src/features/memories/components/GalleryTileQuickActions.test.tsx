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
  deleteMemoryAction: vi.fn(),
  requestMemoryCoverUploadUrlAction: vi.fn(),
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

import { MemoryDetailView } from '@/features/memories/components/MemoryDetailView'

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

function renderDetail(mediaItems: MediaItem[] = [media1]) {
  return render(
    <ToastProvider dismissLabel="Cerrar aviso" regionLabel="Avisos">
      <MemoryDetailView
        memory={baseMemory}
        mediaItems={mediaItems}
        folderOptions={[]}
        initialPhotoId={null}
      />
    </ToastProvider>,
  )
}

describe('MemoryDetailView gallery tile quick reactions & quick comments', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    listCommentsActionMock.mockResolvedValue(success({ items: [], nextCursor: null }))
  })

  it('reacts inline on desktop tile, updates counts, and still opens lightbox on thumbnail click', async () => {
    const user = userEvent.setup()
    setMediaReactionActionMock.mockResolvedValueOnce(
      success({
        likeCount: 6,
        likedByMe: true,
        myReaction: 'wow',
        reactionCounts: { like: 1, love: 3, haha: 1, sad: 0, wow: 1 },
      }),
    )

    renderDetail()

    const quickBar = screen.getByRole('group', {
      name: memoriesCopy.memoryDetail.tileQuickActionsAria,
    })
    await user.click(
      within(quickBar).getByRole('button', { name: memoriesCopy.likes.reactions.wow.label }),
    )

    await waitFor(() => {
      expect(setMediaReactionActionMock).toHaveBeenCalledWith('media-1', 'mem-1', 'wow')
    })
    expect(replaceMock).not.toHaveBeenCalled()
    expect(
      screen.getByRole('button', {
        name: memoriesCopy.memoryDetail.tileMobilePillAria(6, 1),
      }),
    ).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: memoriesCopy.memoryDetail.openPhoto(1, 1) }),
    )
    expect(replaceMock).toHaveBeenCalledWith(`${routes.memoryDetail('mem-1')}?foto=media-1`, {
      scroll: false,
    })
  })

  it('reverts tile reaction and shows error toast when setMediaReactionAction fails', async () => {
    const user = userEvent.setup()
    setMediaReactionActionMock.mockResolvedValueOnce(failure('Error'))

    renderDetail()

    const quickBar = screen.getByRole('group', {
      name: memoriesCopy.memoryDetail.tileQuickActionsAria,
    })
    await user.click(
      within(quickBar).getByRole('button', { name: memoriesCopy.likes.reactions.love.label }),
    )

    await waitFor(() => {
      expect(screen.getByText(memoriesCopy.toasts.likeFailed)).toBeInTheDocument()
    })
    expect(
      screen.getByRole('button', {
        name: memoriesCopy.memoryDetail.tileMobilePillAria(5, 1),
      }),
    ).toBeInTheDocument()
  })

  it('opens desktop quick-comment modal, fetches last 2 comments, posts a comment, and opens photo', async () => {
    const user = userEvent.setup()
    listCommentsActionMock
      .mockResolvedValueOnce(success({ items: [], nextCursor: null }))
      .mockResolvedValueOnce(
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

    renderDetail()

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
    expect(replaceMock).toHaveBeenCalledWith(`${routes.memoryDetail('mem-1')}?foto=media-1`, {
      scroll: false,
    })
  })

  it('opens mobile quick sheet with 5-emoji bar and «Ver en grande» button', async () => {
    const user = userEvent.setup()
    setMediaReactionActionMock.mockResolvedValueOnce(
      success({
        likeCount: 6,
        likedByMe: true,
        myReaction: 'haha',
        reactionCounts: { like: 1, love: 3, haha: 2, sad: 0, wow: 0 },
      }),
    )

    renderDetail()

    await user.click(
      screen.getByRole('button', {
        name: memoriesCopy.memoryDetail.tileMobilePillAria(5, 1),
      }),
    )

    const dialog = screen.getByRole('dialog', {
      name: memoriesCopy.memoryDetail.quickCommentsTitle,
    })
    const reactionGroup = within(dialog).getByRole('group', {
      name: memoriesCopy.likes.pickerAriaLabel,
    })
    await user.click(
      within(reactionGroup).getByRole('button', {
        name: memoriesCopy.likes.reactions.haha.label,
      }),
    )

    await waitFor(() => {
      expect(setMediaReactionActionMock).toHaveBeenCalledWith('media-1', 'mem-1', 'haha')
    })

    await user.click(
      within(dialog).getByRole('button', { name: memoriesCopy.memoryDetail.viewLarge }),
    )
    expect(replaceMock).toHaveBeenCalledWith(`${routes.memoryDetail('mem-1')}?foto=media-1`, {
      scroll: false,
    })
  })
})
