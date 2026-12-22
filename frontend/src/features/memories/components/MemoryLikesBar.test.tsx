import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { success } from '@/lib/action-result'
import { memoriesCopy } from '@/features/memories/copy'
import { ToastProvider } from '@/providers/ToastProvider'

const { setMemoryReactionActionMock, setMediaReactionActionMock, listLikesActionMock } = vi.hoisted(
  () => ({
    setMemoryReactionActionMock: vi.fn(),
    setMediaReactionActionMock: vi.fn(),
    listLikesActionMock: vi.fn(),
  }),
)

vi.mock('@/features/memories/social-actions', () => ({
  setMemoryReactionAction: setMemoryReactionActionMock,
  setMediaReactionAction: setMediaReactionActionMock,
  listLikesAction: listLikesActionMock,
}))

import { MemoryLikesBar } from '@/features/memories/components/MemoryLikesBar'

function renderBar(ui: React.ReactElement) {
  return render(
    <ToastProvider dismissLabel="Cerrar aviso" regionLabel="Avisos">
      {ui}
    </ToastProvider>,
  )
}

describe('MemoryLikesBar', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('opens the 5-reaction selector, sets a reaction, switches, and toggles off', async () => {
    const user = userEvent.setup()
    const onLikeChange = vi.fn()
    const loveState = {
      likeCount: 1,
      likedByMe: true,
      myReaction: 'love' as const,
      reactionCounts: { like: 0, love: 1, haha: 0, sad: 0, wow: 0 },
    }
    const clearedState = {
      likeCount: 0,
      likedByMe: false,
      myReaction: null,
      reactionCounts: { like: 0, love: 0, haha: 0, sad: 0, wow: 0 },
    }
    setMemoryReactionActionMock
      .mockResolvedValueOnce(success(loveState))
      .mockResolvedValueOnce(success(clearedState))

    renderBar(
      <MemoryLikesBar
        memoryId="mem-1"
        initialLiked={false}
        initialMyReaction={null}
        initialReactionCounts={{ like: 0, love: 0, haha: 0, sad: 0, wow: 0 }}
        initialCount={0}
        onLikeChange={onLikeChange}
      />,
    )

    await user.click(screen.getByRole('button', { name: memoriesCopy.likes.reactLabel }))
    await user.click(screen.getByRole('button', { name: memoriesCopy.likes.reactions.love.label }))

    await waitFor(() => {
      expect(setMemoryReactionActionMock).toHaveBeenCalledWith('mem-1', 'love')
    })
    expect(onLikeChange).toHaveBeenNthCalledWith(1, loveState)
    expect(screen.getByText(/Me encanta/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Me encanta/ }))
    await user.click(screen.getByRole('button', { name: memoriesCopy.likes.reactions.love.label }))

    await waitFor(() => {
      expect(setMemoryReactionActionMock).toHaveBeenCalledWith('mem-1', null)
    })
    expect(onLikeChange).toHaveBeenNthCalledWith(2, clearedState)
  })

  it('renders each person reaction emoji inside the reactions list modal', async () => {
    const user = userEvent.setup()
    listLikesActionMock.mockResolvedValue(
      success({
        items: [
          {
            userId: 'u-1',
            displayName: 'Sofía Mora',
            username: 'sofia',
            avatarUrl: null,
            kind: 'haha',
            createdAt: '2026-12-20T12:00:00Z',
          },
        ],
        nextCursor: null,
      }),
    )

    renderBar(
      <MemoryLikesBar
        memoryId="mem-1"
        initialLiked
        initialMyReaction="haha"
        initialReactionCounts={{ like: 0, love: 0, haha: 1, sad: 0, wow: 0 }}
        initialCount={1}
      />,
    )

    await user.click(screen.getByRole('button', { name: memoriesCopy.likes.whoLikedButton(1) }))

    await waitFor(() => {
      expect(screen.getByText('Sofía Mora')).toBeInTheDocument()
    })
    expect(screen.getByLabelText(memoriesCopy.likes.reactions.haha.label)).toHaveTextContent('😂')
  })
})
