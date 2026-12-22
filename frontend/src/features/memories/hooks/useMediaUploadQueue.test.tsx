import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { failure, success } from '@/lib/action-result'
import { memoriesCopy } from '@/features/memories/copy'
import { ToastProvider } from '@/providers/ToastProvider'

const {
  requestMediaUploadsActionMock,
  completeMediaUploadActionMock,
  deleteMediaActionMock,
  uploadFileToSignedUrlMock,
  createCommentActionMock,
} = vi.hoisted(() => ({
  requestMediaUploadsActionMock: vi.fn(),
  completeMediaUploadActionMock: vi.fn(),
  deleteMediaActionMock: vi.fn(),
  uploadFileToSignedUrlMock: vi.fn(),
  createCommentActionMock: vi.fn(),
}))

vi.mock('@/providers/ProfileProvider', () => ({
  useProfile: () => ({
    id: 'user-1',
    displayName: 'Ana Pérez',
    avatarUrl: null,
    account: {
      storage: { usedBytes: 100, limitBytes: 1000 },
    },
  }),
}))

vi.mock('@/lib/supabase/storage', () => ({
  uploadFileToSignedUrl: uploadFileToSignedUrlMock,
}))

vi.mock('@/features/memories/actions', () => ({
  requestMediaUploadsAction: requestMediaUploadsActionMock,
  completeMediaUploadAction: completeMediaUploadActionMock,
  deleteMediaAction: deleteMediaActionMock,
}))

vi.mock('@/features/memories/social-actions', () => ({
  createCommentAction: createCommentActionMock,
}))

import { MediaUploadPanel } from '@/features/memories/components/MediaUploadPanel'
import { useMediaUploadQueue } from '@/features/memories/hooks/useMediaUploadQueue'

function Harness({ files }: { files: File[] }) {
  const queue = useMediaUploadQueue({
    memoryId: 'mem-1',
    folderId: 'folder-1',
  })
  return (
    <div>
      <button type="button" onClick={() => void queue.startBatch(files)}>
        Iniciar
      </button>
      <MediaUploadPanel
        state={queue.state}
        counts={queue.counts}
        hasPending={queue.hasPending}
        primaryActionLabel="Listo"
        onCommentChange={queue.setComment}
        onRetryItem={(id) => void queue.retryItem(id)}
        onContinueLater={vi.fn()}
        onPrimaryAction={vi.fn()}
      />
    </div>
  )
}

function renderWithToast(ui: React.ReactElement) {
  return render(
    <ToastProvider dismissLabel="Cerrar aviso" regionLabel="Avisos">
      {ui}
    </ToastProvider>,
  )
}

describe('useMediaUploadQueue optional batch comment', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    uploadFileToSignedUrlMock.mockResolvedValue(true)
    completeMediaUploadActionMock.mockResolvedValue(success({ id: 'm-1', status: 'ready' }))
    createCommentActionMock.mockResolvedValue(
      success({
        id: 'c-1',
        body: 'Recuerdo de verano',
        mediaId: 'm-1',
        author: { userId: 'user-1', displayName: 'Ana Pérez', avatarUrl: null },
        canDelete: true,
        createdAt: '2026-12-20T12:00:00Z',
      }),
    )
  })

  it('posts the optional comment on the first confirmed file and clears the input', async () => {
    const user = userEvent.setup()
    let resolveTickets!: (value: unknown) => void
    requestMediaUploadsActionMock.mockReturnValue(
      new Promise((resolve) => {
        resolveTickets = resolve
      }),
    )

    const file1 = new File(['a'], 'uno.jpg', { type: 'image/jpeg' })
    const file2 = new File(['b'], 'dos.jpg', { type: 'image/jpeg' })

    renderWithToast(<Harness files={[file1, file2]} />)
    await user.click(screen.getByRole('button', { name: 'Iniciar' }))

    const input = screen.getByLabelText(memoriesCopy.upload.commentLabel) as HTMLInputElement
    await user.type(input, '  Recuerdo de verano  ')
    expect(input.value).toBe('  Recuerdo de verano  ')

    resolveTickets({
      ok: true,
      data: {
        items: [
          { mediaId: 'media-1', path: 'p/1', uploadUrl: 'https://example.com/1', token: 't-1' },
          { mediaId: 'media-2', path: 'p/2', uploadUrl: 'https://example.com/2', token: 't-2' },
        ],
      },
    })

    await waitFor(() => {
      expect(createCommentActionMock).toHaveBeenCalledWith('mem-1', {
        body: 'Recuerdo de verano',
        mediaId: 'media-1',
      })
    })
    await waitFor(() => {
      expect(input.value).toBe('')
    })
  })

  it('shows an error toast when the optional comment fails while keeping uploaded files intact', async () => {
    const user = userEvent.setup()
    let resolveTickets!: (value: unknown) => void
    requestMediaUploadsActionMock.mockReturnValue(
      new Promise((resolve) => {
        resolveTickets = resolve
      }),
    )
    createCommentActionMock.mockResolvedValueOnce(failure('Error de red'))

    const file1 = new File(['a'], 'uno.jpg', { type: 'image/jpeg' })
    const file2 = new File(['b'], 'dos.jpg', { type: 'image/jpeg' })

    renderWithToast(<Harness files={[file1, file2]} />)
    await user.click(screen.getByRole('button', { name: 'Iniciar' }))

    const input = screen.getByLabelText(memoriesCopy.upload.commentLabel) as HTMLInputElement
    await user.type(input, 'Comentario que falla')

    resolveTickets({
      ok: true,
      data: {
        items: [
          { mediaId: 'media-1', path: 'p/1', uploadUrl: 'https://example.com/1', token: 't-1' },
          { mediaId: 'media-2', path: 'p/2', uploadUrl: 'https://example.com/2', token: 't-2' },
        ],
      },
    })

    await waitFor(() => {
      expect(screen.getByText(memoriesCopy.media.uploadCommentFailed)).toBeInTheDocument()
    })
    expect(screen.getByText(memoriesCopy.upload.progressSummary(2, 2))).toBeInTheDocument()
    expect(input.value).toBe('Comentario que falla')
  })
})
