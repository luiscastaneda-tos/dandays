import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { success } from '@/lib/action-result'
import { memoriesCopy } from '@/features/memories/copy'
import { DEFAULT_MEMORY_PRIVACY_DRAFT } from '@/features/memories/hooks/memoryPrivacy.reducer'
import type { MemoryAccessData, ShareCandidate } from '@/features/memories/types'
import { ToastProvider } from '@/providers/ToastProvider'

const {
  getMemoryAccessActionMock,
  updateMemoryAccessActionMock,
  searchShareTargetsActionMock,
  getLinkedContactsCountActionMock,
  getFolderAccessActionMock,
} = vi.hoisted(() => ({
  getMemoryAccessActionMock: vi.fn(),
  updateMemoryAccessActionMock: vi.fn(),
  searchShareTargetsActionMock: vi.fn(),
  getLinkedContactsCountActionMock: vi.fn(),
  getFolderAccessActionMock: vi.fn(),
}))

vi.mock('@/features/memories/social-actions', () => ({
  getMemoryAccessAction: getMemoryAccessActionMock,
  updateMemoryAccessAction: updateMemoryAccessActionMock,
  searchShareTargetsAction: searchShareTargetsActionMock,
  getLinkedContactsCountAction: getLinkedContactsCountActionMock,
  getFolderAccessAction: getFolderAccessActionMock,
}))

import { MemoryPrivacyModal } from '@/features/memories/components/MemoryPrivacyModal'

const diegoPerson: ShareCandidate = {
  type: 'person',
  id: '11111111-1111-4111-8111-111111111111',
  displayName: 'Diego',
  avatarUrl: null,
  linked: true,
}

const sofiaPerson: ShareCandidate = {
  type: 'person',
  id: '22222222-2222-4222-8222-222222222222',
  displayName: 'Sofía',
  avatarUrl: null,
  linked: true,
}

const primosTag: ShareCandidate = {
  type: 'tag',
  id: '33333333-3333-4333-8333-333333333333',
  name: 'primos',
  personCount: 4,
  linkedCount: 3,
}

const baseAccessData: MemoryAccessData = {
  viewMode: 'inherit',
  uploadMode: 'selected',
  public: { active: false, link: null },
  inherited: {
    fromFolder: { id: 'f-1', name: 'Familia' },
    count: 5,
    preview: [sofiaPerson],
  },
  viewGrants: [],
  uploadGrants: [{ target: diegoPerson }],
  contactsCount: 23,
  effective: { viewers: 6, uploaders: 1 },
}

function renderWithToast(ui: React.ReactElement) {
  return render(
    <ToastProvider dismissLabel="Cerrar aviso" regionLabel="Avisos">
      {ui}
    </ToastProvider>,
  )
}

describe('MemoryPrivacyModal', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    getMemoryAccessActionMock.mockResolvedValue(success(baseAccessData))
    updateMemoryAccessActionMock.mockResolvedValue(success(baseAccessData))
    searchShareTargetsActionMock.mockResolvedValue(success([diegoPerson, sofiaPerson, primosTag]))
    getLinkedContactsCountActionMock.mockResolvedValue(success(23))
    getFolderAccessActionMock.mockResolvedValue(
      success({
        inheritsAccess: true,
        parent: null,
        direct: [{ target: sofiaPerson, level: 'comment' }],
        inherited: [],
      }),
    )
  })

  it('loads edit mode, shows pinned uploaders in selected view, allows tags in upload, and enforces contacts consistency', async () => {
    const user = userEvent.setup()
    const onSaved = vi.fn()
    const onClose = vi.fn()

    renderWithToast(
      <MemoryPrivacyModal
        open
        memoryId="mem-1"
        folderId="f-1"
        memoryTitle="Los 60 de mamá"
        ownerName="Ana Ruiz"
        onClose={onClose}
        onSaved={onSaved}
      />,
    )

    await waitFor(() => expect(getMemoryAccessActionMock).toHaveBeenCalledWith('mem-1'))

    const viewGroup = screen.getByRole('radiogroup', {
      name: memoriesCopy.privacyModal.viewHeading,
    })
    const uploadGroup = screen.getByRole('radiogroup', {
      name: memoriesCopy.privacyModal.uploadHeading,
    })

    expect(within(viewGroup).getByText('5 personas ven «Familia»')).toBeInTheDocument()
    const qrSoonRadio = within(uploadGroup).getByRole('radio', {
      name: /Cualquiera con cuenta desde el QR/i,
    })
    expect(qrSoonRadio).toHaveAttribute('aria-disabled', 'true')
    expect(
      within(uploadGroup).getByText(memoriesCopy.privacyModal.uploadOptions.qrSoonBadge),
    ).toBeInTheDocument()

    await user.click(within(viewGroup).getByRole('radio', { name: /Solo algunos/i }))
    expect(
      within(viewGroup).getByText(memoriesCopy.privacyModal.pinnedUploadBadge),
    ).toBeInTheDocument()
    expect(within(viewGroup).getByText('Diego')).toBeInTheDocument()

    const uploadSearch = screen.getByLabelText(
      `${memoriesCopy.privacyModal.uploadHeading} ${memoriesCopy.share.searchPlaceholder}`,
    )
    await user.type(uploadSearch, 'primos')
    await waitFor(() => expect(screen.getByText('#primos')).toBeInTheDocument())
    await user.click(screen.getByText('#primos'))

    await user.click(within(uploadGroup).getByRole('radio', { name: /Todos mis contactos/i }))
    expect(within(viewGroup).getByRole('radio', { name: /Todos mis contactos/i })).toHaveAttribute(
      'aria-checked',
      'true',
    )
    expect(within(viewGroup).getByRole('radio', { name: /Solo yo/i })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
    expect(within(viewGroup).getByRole('radio', { name: /Heredar de la rama/i })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
    expect(within(viewGroup).getByRole('radio', { name: /Solo algunos/i })).toHaveAttribute(
      'aria-disabled',
      'true',
    )

    await user.click(within(uploadGroup).getByRole('radio', { name: /Solo algunos/i }))
    await user.click(screen.getByRole('button', { name: memoriesCopy.privacyModal.save }))

    await waitFor(() => {
      expect(updateMemoryAccessActionMock).toHaveBeenCalledWith('mem-1', 'f-1', {
        viewMode: 'contacts',
        uploadMode: 'selected',
        viewGrants: [],
        uploadGrants: [{ personId: diegoPerson.id }, { tagId: primosTag.id }],
        public: false,
      })
      expect(onSaved).toHaveBeenCalledTimes(1)
      expect(onClose).toHaveBeenCalledTimes(1)
    })
  })

  it('requires confirmation when activating public and when deactivating public in edit mode', async () => {
    const user = userEvent.setup()

    getMemoryAccessActionMock.mockResolvedValueOnce(
      success({
        ...baseAccessData,
        uploadMode: 'only_me',
        uploadGrants: [],
      }),
    )

    const { rerender } = renderWithToast(
      <MemoryPrivacyModal
        open
        memoryId="mem-1"
        folderId="f-1"
        memoryTitle="Los 60 de mamá"
        ownerName="Ana Ruiz"
        onClose={vi.fn()}
        onSaved={vi.fn()}
      />,
    )

    const viewGroup = await screen.findByRole('radiogroup', {
      name: memoriesCopy.privacyModal.viewHeading,
    })
    await user.click(within(viewGroup).getByRole('radio', { name: /Público/i }))
    await user.click(screen.getByRole('button', { name: memoriesCopy.privacyModal.save }))

    const confirmPublicDialog = screen.getByRole('dialog', {
      name: memoriesCopy.privacyModal.confirmPublic.title,
    })
    await user.click(
      within(confirmPublicDialog).getByRole('button', {
        name: memoriesCopy.privacyModal.confirmPublic.confirm,
      }),
    )

    await waitFor(() => {
      expect(updateMemoryAccessActionMock).toHaveBeenCalledWith('mem-1', 'f-1', {
        viewMode: 'contacts',
        uploadMode: 'only_me',
        viewGrants: [],
        uploadGrants: [],
        public: true,
      })
    })

    getMemoryAccessActionMock.mockResolvedValueOnce(
      success({
        ...baseAccessData,
        viewMode: 'contacts',
        uploadMode: 'only_me',
        uploadGrants: [],
        public: {
          active: true,
          link: {
            id: 'l-1',
            token: 'abc',
            url: 'https://dandays.app/r/abc',
            accessMode: 'view_only',
            createdAt: '2026-12-21T15:00:00Z',
          },
        },
      }),
    )

    rerender(
      <ToastProvider dismissLabel="Cerrar aviso" regionLabel="Avisos">
        <MemoryPrivacyModal
          key="second"
          open
          memoryId="mem-2"
          folderId="f-1"
          memoryTitle="Los 60 de mamá"
          ownerName="Ana Ruiz"
          onClose={vi.fn()}
          onSaved={vi.fn()}
        />
      </ToastProvider>,
    )

    const viewGroup2 = await screen.findByRole('radiogroup', {
      name: memoriesCopy.privacyModal.viewHeading,
    })
    await user.click(within(viewGroup2).getByRole('radio', { name: /Solo yo/i }))
    await user.click(screen.getByRole('button', { name: memoriesCopy.privacyModal.save }))

    const confirmUnpublicDialog = screen.getByRole('dialog', {
      name: memoriesCopy.privacyModal.confirmUnpublic.title,
    })
    expect(within(confirmUnpublicDialog).getByText('Quedará en: Solo yo')).toBeInTheDocument()
    await user.click(
      within(confirmUnpublicDialog).getByRole('button', {
        name: memoriesCopy.privacyModal.confirmUnpublic.confirm,
      }),
    )

    await waitFor(() => {
      expect(updateMemoryAccessActionMock).toHaveBeenCalledWith('mem-2', 'f-1', {
        viewMode: 'only_me',
        uploadMode: 'only_me',
        viewGrants: [],
        uploadGrants: [],
        public: false,
      })
    })
  })

  it('supports draft mode with Listo button and public confirmation without calling updateMemoryAccessAction', async () => {
    const user = userEvent.setup()
    const onApplyDraft = vi.fn()
    const onClose = vi.fn()

    renderWithToast(
      <MemoryPrivacyModal
        open
        folderId="f-1"
        folderName="Familia"
        folderAccess={{ mode: 'shared', inheritsAccess: true, peopleCount: 5, preview: [] }}
        initialDraft={DEFAULT_MEMORY_PRIVACY_DRAFT}
        ownerName="Ana Ruiz"
        onClose={onClose}
        onApplyDraft={onApplyDraft}
      />,
    )

    expect(
      screen.getByRole('dialog', { name: memoriesCopy.privacyModal.draftTitle }),
    ).toBeInTheDocument()

    const viewGroup = screen.getByRole('radiogroup', {
      name: memoriesCopy.privacyModal.viewHeading,
    })
    await user.click(within(viewGroup).getByRole('radio', { name: /Público/i }))
    await user.click(screen.getByRole('button', { name: memoriesCopy.privacyModal.done }))

    const confirmPublicDialog = screen.getByRole('dialog', {
      name: memoriesCopy.privacyModal.confirmPublic.title,
    })
    await user.click(
      within(confirmPublicDialog).getByRole('button', {
        name: memoriesCopy.privacyModal.confirmPublic.confirm,
      }),
    )

    expect(updateMemoryAccessActionMock).not.toHaveBeenCalled()
    expect(onApplyDraft).toHaveBeenCalledWith({
      viewMode: 'contacts',
      uploadMode: 'only_me',
      viewGrants: [],
      uploadGrants: [],
      public: true,
    })
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
