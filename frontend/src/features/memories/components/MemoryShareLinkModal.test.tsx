import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { failure, success } from '@/lib/action-result'
import { memoriesCopy } from '@/features/memories/copy'
import type {
  MemoryDetail,
  MemoryDetailAccessSummary,
  MemoryPublicLink,
} from '@/features/memories/types'
import { ToastProvider } from '@/providers/ToastProvider'

const {
  getMemoryPublicLinkActionMock,
  enableMemoryPublicLinkActionMock,
  rotateMemoryPublicLinkActionMock,
  disableMemoryPublicLinkActionMock,
  qrToDataUrlMock,
  pushMock,
  refreshMock,
} = vi.hoisted(() => ({
  getMemoryPublicLinkActionMock: vi.fn(),
  enableMemoryPublicLinkActionMock: vi.fn(),
  rotateMemoryPublicLinkActionMock: vi.fn(),
  disableMemoryPublicLinkActionMock: vi.fn(),
  qrToDataUrlMock: vi.fn(),
  pushMock: vi.fn(),
  refreshMock: vi.fn(),
}))

vi.mock('qrcode', () => ({
  default: {
    toDataURL: qrToDataUrlMock,
  },
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock, refresh: refreshMock, replace: vi.fn() }),
}))

vi.mock('@/providers/ProfileProvider', () => ({
  useProfile: () => ({
    id: 'u-1',
    displayName: 'Ana Ruiz',
    avatarUrl: null,
  }),
}))

vi.mock('@/features/memories/actions', () => ({
  getMemoryPublicLinkAction: getMemoryPublicLinkActionMock,
  enableMemoryPublicLinkAction: enableMemoryPublicLinkActionMock,
  rotateMemoryPublicLinkAction: rotateMemoryPublicLinkActionMock,
  disableMemoryPublicLinkAction: disableMemoryPublicLinkActionMock,
  deleteMemoryAction: vi.fn(),
}))

vi.mock('@/features/memories/social-actions', () => ({
  getMemoryAccessAction: vi.fn().mockResolvedValue(
    success({
      viewMode: 'contacts',
      uploadMode: 'only_me',
      public: { active: false, link: null },
      inherited: { fromFolder: { id: 'f-1', name: 'Familia' }, count: 0, preview: [] },
      viewGrants: [],
      uploadGrants: [],
      contactsCount: 10,
      effective: { viewers: 10, uploaders: 0 },
    }),
  ),
  updateMemoryAccessAction: vi.fn(),
  searchShareTargetsAction: vi.fn().mockResolvedValue(success([])),
  setMediaReactionAction: vi.fn(),
  setMemoryReactionAction: vi.fn(),
  listCommentsAction: vi.fn().mockResolvedValue(success({ items: [], nextCursor: null })),
}))

import { MemoryDetailView } from '@/features/memories/components/MemoryDetailView'
import { MemoryShareLinkModal } from '@/features/memories/components/MemoryShareLinkModal'
import { toPublicLinkQrFilename } from '@/features/memories/components/publicLinkQr'

const sampleLink: MemoryPublicLink = {
  id: '11111111-1111-4111-8111-111111111111',
  token: 'k7Qm2xPa9RfT4wLb8nZc3v',
  url: 'https://dandays.app/r/k7Qm2xPa9RfT4wLb8nZc3v',
  accessMode: 'view_only',
  createdAt: '2026-12-21T15:00:00Z',
}

const rotatedLink: MemoryPublicLink = {
  id: '22222222-2222-4222-8222-222222222222',
  token: 'z9Xp4kLm2QaB7wNc5rYd1s',
  url: 'https://dandays.app/r/z9Xp4kLm2QaB7wNc5rYd1s',
  accessMode: 'view_only',
  createdAt: '2026-12-21T16:00:00Z',
}

const contactsAccess: MemoryDetailAccessSummary = {
  viewMode: 'contacts',
  uploadMode: 'only_me',
  isPublic: false,
  inherited: null,
  direct: { comment: 0, contribute: 0 },
  peopleCount: 10,
  preview: [{ displayName: 'Diego', avatarUrl: null }],
}

const onlyMeAccess: MemoryDetailAccessSummary = {
  viewMode: 'only_me',
  uploadMode: 'only_me',
  isPublic: false,
  inherited: null,
  direct: { comment: 0, contribute: 0 },
  peopleCount: 0,
  preview: [],
}

const publicAccess: MemoryDetailAccessSummary = {
  viewMode: 'contacts',
  uploadMode: 'only_me',
  isPublic: true,
  inherited: null,
  direct: { comment: 0, contribute: 0 },
  peopleCount: 10,
  preview: [{ displayName: 'Diego', avatarUrl: null }],
}

const baseMemory: MemoryDetail = {
  id: 'mem-1',
  title: 'Los 60 de mamá',
  description: null,
  happenedAt: null,
  place: 'Casa de la abuela',
  emotions: [],
  folder: { id: 'f-1', name: 'Familia' },
  breadcrumbs: [{ id: 'f-1', name: 'Familia' }],
  owner: { userId: 'u-1', displayName: 'Ana Ruiz', username: 'ana', avatarUrl: null },
  cover: null,
  mentions: [],
  counts: { photos: 0, videos: 0, audios: 0, comments: 0, likes: 0 },
  likes: {
    likedByMe: false,
    myReaction: null,
    reactionCounts: { like: 0, love: 0, haha: 0, sad: 0, wow: 0 },
    preview: [],
  },
  contributions: [],
  storageBytes: null,
  access: publicAccess,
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

function renderWithToast(ui: React.ReactElement) {
  return render(
    <ToastProvider dismissLabel="Cerrar aviso" regionLabel="Avisos">
      {ui}
    </ToastProvider>,
  )
}

describe('toPublicLinkQrFilename', () => {
  it('builds a slugified png filename and falls back when empty', () => {
    expect(toPublicLinkQrFilename('Los 60 de mamá!')).toBe('dandays-los-60-de-mama-qr.png')
    expect(toPublicLinkQrFilename('   ---   ')).toBe('dandays-recuerdo-qr.png')
  })
})

describe('MemoryShareLinkModal', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    qrToDataUrlMock.mockResolvedValue('data:image/png;base64,ZmFrZXFy')
  })

  it('does not render when canShare is false', () => {
    renderWithToast(
      <MemoryShareLinkModal
        open
        memoryId="mem-1"
        memoryTitle="Los 60 de mamá"
        canShare={false}
        access={contactsAccess}
        onOpenPrivacy={vi.fn()}
        onClose={vi.fn()}
      />,
    )

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(getMemoryPublicLinkActionMock).not.toHaveBeenCalled()
  })

  it('shows non-public state with family link when viewMode !== only_me and enables public link', async () => {
    const user = userEvent.setup()
    const onOpenPrivacy = vi.fn()
    const onClose = vi.fn()
    const onLinkChanged = vi.fn()
    const writeTextMock = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: writeTextMock },
    })

    getMemoryPublicLinkActionMock.mockResolvedValue(success(null))
    enableMemoryPublicLinkActionMock.mockResolvedValue(success(sampleLink))

    renderWithToast(
      <MemoryShareLinkModal
        open
        memoryId="mem-1"
        memoryTitle="Los 60 de mamá"
        access={contactsAccess}
        ownerName="Ana Ruiz"
        onOpenPrivacy={onOpenPrivacy}
        onLinkChanged={onLinkChanged}
        onClose={onClose}
      />,
    )

    const { memoryShareModal, publicLink } = memoriesCopy.share
    await waitFor(() =>
      expect(screen.getByText(memoryShareModal.notPublicTitle)).toBeInTheDocument(),
    )
    expect(screen.getByText(memoryShareModal.familyLinkTitle)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: memoryShareModal.copy }))
    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledWith(expect.stringMatching(/\/recuerdos\/mem-1$/))
      expect(screen.getByText(publicLink.copiedToast)).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: memoryShareModal.makePublic }))
    const enableDialog = screen.getByRole('dialog', {
      name: publicLink.enableModal.title,
    })
    await user.click(
      within(enableDialog).getByRole('button', { name: publicLink.enableModal.confirm }),
    )

    await waitFor(() => {
      expect(enableMemoryPublicLinkActionMock).toHaveBeenCalledWith('mem-1')
      expect(onLinkChanged).toHaveBeenCalledTimes(1)
      expect(screen.getByText(memoryShareModal.activePill)).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: memoryShareModal.openPrivacy }))
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(onOpenPrivacy).toHaveBeenCalledTimes(1)
  })

  it('warns clearly when viewMode === only_me and hides family link', async () => {
    getMemoryPublicLinkActionMock.mockResolvedValue(success(null))

    renderWithToast(
      <MemoryShareLinkModal
        open
        memoryId="mem-1"
        memoryTitle="Los 60 de mamá"
        access={onlyMeAccess}
        onOpenPrivacy={vi.fn()}
        onClose={vi.fn()}
      />,
    )

    const { memoryShareModal } = memoriesCopy.share
    await waitFor(() =>
      expect(screen.getByText(memoryShareModal.notPublicOnlyMeWarning)).toBeInTheDocument(),
    )
    expect(screen.queryByText(memoryShareModal.familyLinkTitle)).not.toBeInTheDocument()
  })

  it('supports QR download, print, copy, share, rotate, and disable with base mode note', async () => {
    const user = userEvent.setup()
    getMemoryPublicLinkActionMock.mockResolvedValue(success(sampleLink))
    rotateMemoryPublicLinkActionMock.mockResolvedValue(success(rotatedLink))
    disableMemoryPublicLinkActionMock
      .mockResolvedValueOnce(failure(memoriesCopy.share.publicLink.updateError))
      .mockResolvedValueOnce(success(null))

    const writeTextMock = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: writeTextMock },
    })

    const shareMock = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: shareMock,
    })

    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {})
    const getContextSpy = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      fillStyle: '',
      font: '',
      textAlign: 'center',
      textBaseline: 'top',
      fillRect: vi.fn(),
      drawImage: vi.fn(),
      fillText: vi.fn(),
      measureText: vi.fn().mockReturnValue({ width: 100 }),
    } as unknown as CanvasRenderingContext2D)
    const toDataURLSpy = vi
      .spyOn(HTMLCanvasElement.prototype, 'toDataURL')
      .mockReturnValue('data:image/png;base64,Y2FudmFz')

    const OriginalImage = window.Image
    class MockImage {
      onload: (() => void) | null = null
      onerror: (() => void) | null = null
      set src(_value: string) {
        queueMicrotask(() => {
          this.onload?.()
        })
      }
    }
    vi.stubGlobal('Image', MockImage)
    const anchorClickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {})

    renderWithToast(
      <MemoryShareLinkModal
        open
        memoryId="mem-1"
        memoryTitle="Los 60 de mamá"
        access={publicAccess}
        ownerName="Ana Ruiz"
        memoryDateLabel="14 de diciembre de 2025"
        memoryPlace="Casa de la abuela"
        onOpenPrivacy={vi.fn()}
        onClose={vi.fn()}
      />,
    )

    const { memoryShareModal, publicLink } = memoriesCopy.share
    await waitFor(() =>
      expect(screen.getByRole('button', { name: publicLink.copyLink })).toBeEnabled(),
    )

    await user.click(screen.getByRole('button', { name: publicLink.copyLink }))
    expect(writeTextMock).toHaveBeenCalledWith(sampleLink.url)

    await user.click(screen.getByRole('button', { name: publicLink.share }))
    expect(shareMock).toHaveBeenCalledWith({ title: 'Los 60 de mamá', url: sampleLink.url })

    await user.click(screen.getByRole('button', { name: publicLink.downloadImage }))
    await waitFor(() => expect(anchorClickSpy).toHaveBeenCalledTimes(1))

    await user.click(screen.getByRole('button', { name: publicLink.print }))
    const printDialog = screen.getByRole('dialog', { name: publicLink.printModal.title })
    await user.click(
      within(printDialog).getByRole('button', { name: publicLink.printModal.printAction }),
    )
    expect(printSpy).toHaveBeenCalledTimes(1)
    await user.click(
      within(printDialog).getByRole('button', { name: memoriesCopy.folderDialogs.cancel }),
    )

    await user.click(screen.getByRole('button', { name: publicLink.rotateAction }))
    const rotateDialog = screen.getByRole('dialog', { name: publicLink.rotateModal.title })
    await user.click(
      within(rotateDialog).getByRole('button', { name: publicLink.rotateModal.confirm }),
    )
    await waitFor(() =>
      expect(screen.getByLabelText(publicLink.urlAriaLabel)).toHaveValue(
        'dandays.app/r/z9Xp4kLm2QaB7wNc5rYd1s',
      ),
    )

    await user.click(screen.getByRole('button', { name: publicLink.disableAction }))
    const disableDialog1 = screen.getByRole('dialog', { name: publicLink.disableModal.title })
    expect(
      within(disableDialog1).getByText(
        memoryShareModal.disableConfirmExtra(memoriesCopy.privacyModal.modeLabels.contacts),
      ),
    ).toBeInTheDocument()
    await user.click(
      within(disableDialog1).getByRole('button', { name: publicLink.disableModal.confirm }),
    )
    await waitFor(() => expect(screen.getByText(publicLink.updateError)).toBeInTheDocument())

    await user.click(screen.getByRole('button', { name: publicLink.disableAction }))
    const disableDialog2 = screen.getByRole('dialog', { name: publicLink.disableModal.title })
    await user.click(
      within(disableDialog2).getByRole('button', { name: publicLink.disableModal.confirm }),
    )
    await waitFor(() =>
      expect(screen.getByText(memoryShareModal.notPublicTitle)).toBeInTheDocument(),
    )

    vi.stubGlobal('Image', OriginalImage)
    getContextSpy.mockRestore()
    toDataURLSpy.mockRestore()
    anchorClickSpy.mockRestore()
    printSpy.mockRestore()
  })
})

describe('MemoryDetailView separated Privacidad and Compartir buttons', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    qrToDataUrlMock.mockResolvedValue('data:image/png;base64,ZmFrZXFy')
    getMemoryPublicLinkActionMock.mockResolvedValue(success(sampleLink))
  })

  it('shows Privacidad summary and Compartir Público pill and opens each modal separately', async () => {
    const user = userEvent.setup()

    renderWithToast(
      <MemoryDetailView
        memory={baseMemory}
        mediaItems={[]}
        folderOptions={[]}
        initialPhotoId={null}
      />,
    )

    const privacyBtn = screen.getByRole('button', {
      name: memoriesCopy.memoryDetail.privacyButtonAria(
        memoriesCopy.memoryDetail.privacySummaryPublic,
      ),
    })
    expect(privacyBtn).toHaveTextContent('Privacidad · Público')

    const shareBtn = screen.getByRole('button', { name: /Compartir/i })
    expect(within(shareBtn).getByText(memoriesCopy.memoryDetail.publicPill)).toBeInTheDocument()

    await user.click(shareBtn)
    await waitFor(() =>
      expect(
        screen.getByRole('dialog', {
          name: memoriesCopy.share.memoryShareModal.title('Los 60 de mamá'),
        }),
      ).toBeInTheDocument(),
    )

    await user.click(
      screen.getByRole('button', { name: memoriesCopy.share.memoryShareModal.openPrivacy }),
    )
    await waitFor(() =>
      expect(
        screen.getByRole('dialog', {
          name: memoriesCopy.privacyModal.title('Los 60 de mamá'),
        }),
      ).toBeInTheDocument(),
    )
  })
})
