import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { failure, success } from '@/lib/action-result'
import { memoriesCopy } from '@/features/memories/copy'
import type { MemoryPublicLink } from '@/features/memories/types'
import { ToastProvider } from '@/providers/ToastProvider'

const {
  getMemoryPublicLinkActionMock,
  enableMemoryPublicLinkActionMock,
  rotateMemoryPublicLinkActionMock,
  disableMemoryPublicLinkActionMock,
  getMemoryAccessActionMock,
  getFolderAccessActionMock,
  searchShareTargetsActionMock,
  qrToDataUrlMock,
} = vi.hoisted(() => ({
  getMemoryPublicLinkActionMock: vi.fn(),
  enableMemoryPublicLinkActionMock: vi.fn(),
  rotateMemoryPublicLinkActionMock: vi.fn(),
  disableMemoryPublicLinkActionMock: vi.fn(),
  getMemoryAccessActionMock: vi.fn(),
  getFolderAccessActionMock: vi.fn(),
  searchShareTargetsActionMock: vi.fn(),
  qrToDataUrlMock: vi.fn(),
}))

vi.mock('qrcode', () => ({
  default: {
    toDataURL: qrToDataUrlMock,
  },
}))

vi.mock('@/features/memories/actions', () => ({
  getMemoryPublicLinkAction: getMemoryPublicLinkActionMock,
  enableMemoryPublicLinkAction: enableMemoryPublicLinkActionMock,
  rotateMemoryPublicLinkAction: rotateMemoryPublicLinkActionMock,
  disableMemoryPublicLinkAction: disableMemoryPublicLinkActionMock,
}))

vi.mock('@/features/memories/social-actions', () => ({
  getMemoryAccessAction: getMemoryAccessActionMock,
  getFolderAccessAction: getFolderAccessActionMock,
  searchShareTargetsAction: searchShareTargetsActionMock,
  updateFolderAccessAction: vi.fn(),
  updateMemoryAccessAction: vi.fn(),
}))

import { PublicLinkSection } from '@/features/memories/components/PublicLinkSection'
import { toPublicLinkQrFilename } from '@/features/memories/components/publicLinkQr'
import { ShareAccessModal } from '@/features/memories/components/share/ShareAccessModal'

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

describe('PublicLinkSection', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    qrToDataUrlMock.mockResolvedValue('data:image/png;base64,ZmFrZXFy')
    getMemoryAccessActionMock.mockResolvedValue(
      success({
        parent: { id: 'f-1', name: 'Familia' },
        direct: [],
        inherited: [],
      }),
    )
    getFolderAccessActionMock.mockResolvedValue(
      success({
        inheritsAccess: true,
        parent: null,
        direct: [],
        inherited: [],
      }),
    )
    searchShareTargetsActionMock.mockResolvedValue(success([]))
  })

  it('does not render when canShare is false', () => {
    renderWithToast(
      <PublicLinkSection open memoryId="mem-1" memoryTitle="Los 60 de mamá" canShare={false} />,
    )

    expect(screen.queryByRole('switch')).not.toBeInTheDocument()
    expect(getMemoryPublicLinkActionMock).not.toHaveBeenCalled()
  })

  it('loads off state, confirms activation, and renders active QR controls', async () => {
    const user = userEvent.setup()
    let resolveLoad!: (value: ReturnType<typeof success<MemoryPublicLink | null>>) => void
    getMemoryPublicLinkActionMock.mockReturnValue(
      new Promise((resolve) => {
        resolveLoad = resolve
      }),
    )
    enableMemoryPublicLinkActionMock.mockResolvedValue(success(sampleLink))

    renderWithToast(
      <PublicLinkSection
        open
        memoryId="mem-1"
        memoryTitle="Los 60 de mamá"
        ownerName="Ana Ruiz"
        memoryDateLabel="14 de diciembre de 2025"
        memoryPlace="Casa de la abuela"
      />,
    )

    const toggle = screen.getByRole('switch', { name: memoriesCopy.share.publicLink.title })
    expect(toggle).toBeDisabled()
    expect(toggle).toHaveAttribute('aria-checked', 'false')
    expect(screen.getByText(memoriesCopy.share.publicLink.offDescription)).toBeInTheDocument()

    resolveLoad(success(null))
    await waitFor(() => expect(toggle).toBeEnabled())

    await user.click(toggle)

    const enableDialog = screen.getByRole('dialog', {
      name: memoriesCopy.share.publicLink.enableModal.title,
    })
    expect(within(enableDialog).getByText(/Fotos, videos y audios/i)).toBeInTheDocument()
    expect(within(enableDialog).getByText(/Ana Ruiz/)).toBeInTheDocument()
    expect(
      within(enableDialog).getByText(memoriesCopy.share.publicLink.enableModal.wontShowHeading),
    ).toBeInTheDocument()

    await user.click(
      within(enableDialog).getByRole('button', { name: memoriesCopy.folderDialogs.cancel }),
    )
    expect(enableMemoryPublicLinkActionMock).not.toHaveBeenCalled()
    expect(toggle).toHaveAttribute('aria-checked', 'false')

    await user.click(toggle)
    await user.click(
      screen.getByRole('button', { name: memoriesCopy.share.publicLink.enableModal.confirm }),
    )

    await waitFor(() => {
      expect(enableMemoryPublicLinkActionMock).toHaveBeenCalledWith('mem-1')
      expect(toggle).toHaveAttribute('aria-checked', 'true')
    })

    expect(screen.getByText(memoriesCopy.share.publicLink.activeBadge)).toBeInTheDocument()
    expect(
      screen.getByRole('img', { name: memoriesCopy.share.publicLink.qrAriaLabel }),
    ).toBeInTheDocument()

    const urlInput = screen.getByLabelText(memoriesCopy.share.publicLink.urlAriaLabel)
    expect(urlInput).toHaveAttribute('readonly')
    expect(urlInput).toHaveValue('dandays.app/r/k7Qm2xPa9RfT4wLb8nZc3v')

    const radiogroup = screen.getByRole('radiogroup', {
      name: memoriesCopy.share.publicLink.permissionsHeading,
    })
    const viewOnlyOption = within(radiogroup).getByRole('radio', { name: /Solo ver/i })
    const contributeOption = within(radiogroup).getByRole('radio', {
      name: /Ver y subir fotos \(eventos\)/i,
    })
    expect(viewOnlyOption).toHaveAttribute('aria-checked', 'true')
    expect(contributeOption).toHaveAttribute('aria-checked', 'false')
    expect(contributeOption).toHaveAttribute('aria-disabled', 'true')
    expect(
      within(radiogroup).getByText(memoriesCopy.share.publicLink.comingSoonBadge),
    ).toBeInTheDocument()
    expect(screen.getByText(memoriesCopy.share.publicLink.independentNote)).toBeInTheDocument()
  })

  it('copies link, shares via navigator.share with fallback, downloads QR, and prints sheet', async () => {
    const user = userEvent.setup()
    getMemoryPublicLinkActionMock.mockResolvedValue(success(sampleLink))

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

    const fillRectMock = vi.fn()
    const drawImageMock = vi.fn()
    const fillTextMock = vi.fn()
    const measureTextMock = vi.fn().mockReturnValue({ width: 100 })
    const getContextSpy = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      fillStyle: '',
      font: '',
      textAlign: 'center',
      textBaseline: 'top',
      fillRect: fillRectMock,
      drawImage: drawImageMock,
      fillText: fillTextMock,
      measureText: measureTextMock,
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
      <PublicLinkSection
        open
        memoryId="mem-1"
        memoryTitle="Los 60 de mamá"
        ownerName="Ana Ruiz"
        memoryDateLabel="14 de diciembre de 2025"
        memoryPlace="Casa de la abuela"
      />,
    )

    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: memoriesCopy.share.publicLink.copyLink }),
      ).toBeEnabled(),
    )

    await user.click(screen.getByRole('button', { name: memoriesCopy.share.publicLink.copyLink }))
    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledWith(sampleLink.url)
      expect(screen.getByText(memoriesCopy.share.publicLink.copiedToast)).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: memoriesCopy.share.publicLink.share }))
    expect(shareMock).toHaveBeenCalledWith({ title: 'Los 60 de mamá', url: sampleLink.url })

    Object.defineProperty(navigator, 'share', { configurable: true, value: undefined })
    await user.click(screen.getByRole('button', { name: memoriesCopy.share.publicLink.share }))
    expect(writeTextMock).toHaveBeenCalledTimes(2)

    await user.click(
      screen.getByRole('button', { name: memoriesCopy.share.publicLink.downloadImage }),
    )
    await waitFor(() => {
      expect(drawImageMock).toHaveBeenCalledTimes(1)
      expect(anchorClickSpy).toHaveBeenCalledTimes(1)
    })

    await user.click(screen.getByRole('button', { name: memoriesCopy.share.publicLink.print }))
    const printDialog = screen.getByRole('dialog', {
      name: memoriesCopy.share.publicLink.printModal.title,
    })
    expect(within(printDialog).getByText('Los 60 de mamá')).toBeInTheDocument()
    expect(
      within(printDialog).getByText('14 de diciembre de 2025 · Casa de la abuela'),
    ).toBeInTheDocument()
    expect(
      within(printDialog).getByText('Compartido por Ana Ruiz · no necesitas cuenta'),
    ).toBeInTheDocument()

    await user.click(
      within(printDialog).getByRole('button', {
        name: memoriesCopy.share.publicLink.printModal.printAction,
      }),
    )
    expect(printSpy).toHaveBeenCalledTimes(1)

    vi.stubGlobal('Image', OriginalImage)
    getContextSpy.mockRestore()
    toDataURLSpy.mockRestore()
    anchorClickSpy.mockRestore()
    printSpy.mockRestore()
  })

  it('rotates, disables via switch/button, and shows error toast on action failure', async () => {
    const user = userEvent.setup()
    getMemoryPublicLinkActionMock.mockResolvedValue(success(sampleLink))
    rotateMemoryPublicLinkActionMock.mockResolvedValue(success(rotatedLink))
    disableMemoryPublicLinkActionMock
      .mockResolvedValueOnce(failure(memoriesCopy.share.publicLink.updateError))
      .mockResolvedValueOnce(success(null))

    renderWithToast(
      <PublicLinkSection open memoryId="mem-1" memoryTitle="Los 60 de mamá" ownerName="Ana Ruiz" />,
    )

    await waitFor(() =>
      expect(screen.getByText(memoriesCopy.share.publicLink.activeBadge)).toBeInTheDocument(),
    )

    await user.click(
      screen.getByRole('button', { name: memoriesCopy.share.publicLink.rotateAction }),
    )
    const rotateDialog = screen.getByRole('dialog', {
      name: memoriesCopy.share.publicLink.rotateModal.title,
    })
    await user.click(
      within(rotateDialog).getByRole('button', {
        name: memoriesCopy.share.publicLink.rotateModal.confirm,
      }),
    )
    await waitFor(() => {
      expect(rotateMemoryPublicLinkActionMock).toHaveBeenCalledWith('mem-1')
      expect(screen.getByLabelText(memoriesCopy.share.publicLink.urlAriaLabel)).toHaveValue(
        'dandays.app/r/z9Xp4kLm2QaB7wNc5rYd1s',
      )
      expect(screen.getByText(memoriesCopy.share.publicLink.rotatedToast)).toBeInTheDocument()
    })

    await user.click(screen.getByRole('switch', { name: memoriesCopy.share.publicLink.title }))
    const disableDialog1 = screen.getByRole('dialog', {
      name: memoriesCopy.share.publicLink.disableModal.title,
    })
    await user.click(
      within(disableDialog1).getByRole('button', {
        name: memoriesCopy.share.publicLink.disableModal.confirm,
      }),
    )
    await waitFor(() => {
      expect(screen.getByText(memoriesCopy.share.publicLink.updateError)).toBeInTheDocument()
      expect(
        screen.getByRole('switch', { name: memoriesCopy.share.publicLink.title }),
      ).toHaveAttribute('aria-checked', 'true')
    })

    await user.click(
      screen.getByRole('button', { name: memoriesCopy.share.publicLink.disableAction }),
    )
    const disableDialog2 = screen.getByRole('dialog', {
      name: memoriesCopy.share.publicLink.disableModal.title,
    })
    await user.click(
      within(disableDialog2).getByRole('button', {
        name: memoriesCopy.share.publicLink.disableModal.confirm,
      }),
    )
    await waitFor(() => {
      expect(screen.getByText(memoriesCopy.share.publicLink.disabledToast)).toBeInTheDocument()
      expect(
        screen.getByRole('switch', { name: memoriesCopy.share.publicLink.title }),
      ).toHaveAttribute('aria-checked', 'false')
    })
  })
})

describe('ShareAccessModal with PublicLinkSection', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    qrToDataUrlMock.mockResolvedValue('data:image/png;base64,ZmFrZXFy')
    getMemoryPublicLinkActionMock.mockResolvedValue(success(null))
    enableMemoryPublicLinkActionMock.mockResolvedValue(success(sampleLink))
    getMemoryAccessActionMock.mockResolvedValue(
      success({
        parent: { id: 'f-1', name: 'Familia' },
        direct: [],
        inherited: [],
      }),
    )
    getFolderAccessActionMock.mockResolvedValue(
      success({
        inheritsAccess: true,
        parent: null,
        direct: [],
        inherited: [],
      }),
    )
    searchShareTargetsActionMock.mockResolvedValue(success([]))
  })

  it('mounts PublicLinkSection for memories without triggering discard warning on close', async () => {
    const user = userEvent.setup()
    const onCloseMock = vi.fn()

    renderWithToast(
      <ShareAccessModal
        open
        resourceType="memory"
        memoryId="mem-1"
        folderId="f-1"
        resourceTitle="Los 60 de mamá"
        canShare
        ownerName="Ana Ruiz"
        onClose={onCloseMock}
        onSaved={vi.fn()}
      />,
    )

    const toggle = await screen.findByRole('switch', {
      name: memoriesCopy.share.publicLink.title,
    })
    await waitFor(() => expect(toggle).toBeEnabled())

    await user.click(toggle)
    await user.click(
      screen.getByRole('button', { name: memoriesCopy.share.publicLink.enableModal.confirm }),
    )
    await waitFor(() =>
      expect(screen.getByText(memoriesCopy.share.publicLink.activeBadge)).toBeInTheDocument(),
    )

    await user.click(screen.getByRole('button', { name: memoriesCopy.folderDialogs.close }))
    expect(screen.queryByText(memoriesCopy.share.discardTitle)).not.toBeInTheDocument()
    expect(onCloseMock).toHaveBeenCalledTimes(1)
  })

  it('does not mount PublicLinkSection for folders or when canShare is false', async () => {
    const { rerender } = renderWithToast(
      <ShareAccessModal
        open
        resourceType="folder"
        folderId="f-1"
        resourceTitle="Familia"
        onClose={vi.fn()}
        onSaved={vi.fn()}
      />,
    )

    await waitFor(() => expect(getFolderAccessActionMock).toHaveBeenCalledWith('f-1'))
    expect(
      screen.queryByRole('switch', { name: memoriesCopy.share.publicLink.title }),
    ).not.toBeInTheDocument()

    rerender(
      <ToastProvider dismissLabel="Cerrar aviso" regionLabel="Avisos">
        <ShareAccessModal
          open
          resourceType="memory"
          memoryId="mem-1"
          folderId="f-1"
          resourceTitle="Los 60 de mamá"
          canShare={false}
          onClose={vi.fn()}
          onSaved={vi.fn()}
        />
      </ToastProvider>,
    )

    await waitFor(() => expect(getMemoryAccessActionMock).toHaveBeenCalledWith('mem-1'))
    expect(
      screen.queryByRole('switch', { name: memoriesCopy.share.publicLink.title }),
    ).not.toBeInTheDocument()
  })
})
