import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { success } from '@/lib/action-result'
import { memoriesCopy } from '@/features/memories/copy'
import type { FolderOption, MemoryDetail, PersonChoice } from '@/features/memories/types'
import { PersonQuickCreateProvider } from '@/providers/PersonQuickCreateProvider'
import { ToastProvider } from '@/providers/ToastProvider'

const {
  pushMock,
  createMemoryActionMock,
  updateMemoryActionMock,
  searchMentionPersonsActionMock,
  getLinkedContactsCountActionMock,
  getFolderAccessActionMock,
  searchShareTargetsActionMock,
} = vi.hoisted(() => ({
  pushMock: vi.fn(),
  createMemoryActionMock: vi.fn(),
  updateMemoryActionMock: vi.fn(),
  searchMentionPersonsActionMock: vi.fn(),
  getLinkedContactsCountActionMock: vi.fn(),
  getFolderAccessActionMock: vi.fn(),
  searchShareTargetsActionMock: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock, refresh: vi.fn() }),
}))

vi.mock('@/providers/ProfileProvider', () => ({
  useProfile: () => ({
    id: 'user-1',
    displayName: 'Ana Pérez',
    avatarUrl: null,
  }),
}))

vi.mock('@/features/memories/actions', () => ({
  createMemoryAction: createMemoryActionMock,
  updateMemoryAction: updateMemoryActionMock,
  searchMentionPersonsAction: searchMentionPersonsActionMock,
}))

vi.mock('@/features/memories/social-actions', () => ({
  getLinkedContactsCountAction: getLinkedContactsCountActionMock,
  getFolderAccessAction: getFolderAccessActionMock,
  searchShareTargetsAction: searchShareTargetsActionMock,
  getMemoryAccessAction: vi.fn(),
  updateMemoryAccessAction: vi.fn(),
}))

import { MentionPickerPanel } from '@/features/memories/components/MentionPickerPanel'
import { MemoryComposerModal } from '@/features/memories/components/MemoryComposerModal'

const familiaFolder: FolderOption = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Familia',
  parentId: null,
  depth: 0,
  access: null,
}

const viajesFolder: FolderOption = {
  id: '22222222-2222-4222-8222-222222222222',
  name: 'Viajes',
  parentId: null,
  depth: 0,
  access: { mode: 'shared', inheritsAccess: true, peopleCount: 5, preview: [] },
}

const folderOptions: FolderOption[] = [familiaFolder, viajesFolder]

const sampleMemory: MemoryDetail = {
  id: '33333333-3333-4333-8333-333333333333',
  title: 'Tarde en Oaxaca',
  description: null,
  happenedAt: null,
  place: null,
  emotions: [],
  folder: { id: familiaFolder.id, name: familiaFolder.name },
  breadcrumbs: [{ id: familiaFolder.id, name: familiaFolder.name }],
  owner: { userId: 'user-1', displayName: 'Ana Pérez', username: 'ana', avatarUrl: null },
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

function renderWithProviders(ui: React.ReactElement) {
  return render(
    <ToastProvider dismissLabel="Cerrar aviso" regionLabel="Avisos">
      <PersonQuickCreateProvider dialog={null}>{ui}</PersonQuickCreateProvider>
    </ToastProvider>,
  )
}

describe('MemoryComposerModal', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    searchMentionPersonsActionMock.mockResolvedValue(success([]))
    createMemoryActionMock.mockResolvedValue(success(sampleMemory))
    getLinkedContactsCountActionMock.mockResolvedValue(success(12))
    getFolderAccessActionMock.mockResolvedValue(
      success({ inheritsAccess: true, parent: null, direct: [], inherited: [] }),
    )
    searchShareTargetsActionMock.mockResolvedValue(success([]))
  })

  it('requires selecting a folder when opened without defaultFolderId', async () => {
    const user = userEvent.setup()
    const onSaved = vi.fn()

    renderWithProviders(
      <MemoryComposerModal
        open
        mode="create"
        folderOptions={folderOptions}
        onClose={vi.fn()}
        onSaved={onSaved}
      />,
    )

    const select = screen.getByLabelText(memoriesCopy.composer.folderLabel) as HTMLSelectElement
    expect(select.value).toBe('')
    expect(
      screen.getByRole('option', { name: memoriesCopy.composer.folderPlaceholder }),
    ).toBeInTheDocument()

    await user.type(screen.getByLabelText(memoriesCopy.composer.titleAriaLabel), 'Tarde en Oaxaca')
    await user.click(screen.getByRole('button', { name: memoriesCopy.composer.submitCreate }))

    expect(createMemoryActionMock).not.toHaveBeenCalled()
    expect(screen.getByText(memoriesCopy.validation.folderRequired)).toBeInTheDocument()

    await user.selectOptions(select, viajesFolder.id)
    expect(screen.queryByText(memoriesCopy.validation.folderRequired)).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: memoriesCopy.composer.submitCreate }))

    await waitFor(() => {
      expect(createMemoryActionMock).toHaveBeenCalledWith(
        expect.objectContaining({
          folderId: viajesFolder.id,
          title: 'Tarde en Oaxaca',
        }),
      )
    })
  })

  it('keeps defaultFolderId preselected when opened inside a folder', async () => {
    const user = userEvent.setup()

    renderWithProviders(
      <MemoryComposerModal
        open
        mode="create"
        folderOptions={folderOptions}
        defaultFolderId={viajesFolder.id}
        onClose={vi.fn()}
        onSaved={vi.fn()}
      />,
    )

    expect(screen.getByText('Viajes')).toBeInTheDocument()
    expect(screen.queryByLabelText(memoriesCopy.composer.folderLabel)).not.toBeInTheDocument()

    await user.type(screen.getByLabelText(memoriesCopy.composer.titleAriaLabel), 'En Viajes')
    await user.click(screen.getByRole('button', { name: memoriesCopy.composer.submitCreate }))

    await waitFor(() => {
      expect(createMemoryActionMock).toHaveBeenCalledWith(
        expect.objectContaining({
          folderId: viajesFolder.id,
          title: 'En Viajes',
        }),
      )
    })
  })

  it('lets the user switch emotion families, inspect descriptions via title, and toggle up to 5 emotions', async () => {
    const user = userEvent.setup()

    renderWithProviders(
      <MemoryComposerModal
        open
        mode="create"
        folderOptions={folderOptions}
        defaultFolderId={viajesFolder.id}
        onClose={vi.fn()}
        onSaved={vi.fn()}
      />,
    )

    await user.click(screen.getByRole('button', { name: memoriesCopy.composer.addEmotion }))

    const alegriaChip = screen.getByRole('button', { name: 'Alegría' })
    expect(alegriaChip).toHaveAttribute('title', 'Placer y energía positiva ante algo bueno.')
    await user.click(alegriaChip)

    await user.click(screen.getByRole('tab', { name: /Tristeza y melancolía/ }))
    const nostalgiaChip = screen.getByRole('button', { name: 'Nostalgia' })
    await user.click(nostalgiaChip)

    await user.type(screen.getByLabelText(memoriesCopy.composer.titleAriaLabel), 'Con emociones')
    await user.click(screen.getByRole('button', { name: memoriesCopy.composer.submitCreate }))

    await waitFor(() => {
      expect(createMemoryActionMock).toHaveBeenCalledWith(
        expect.objectContaining({
          emotions: ['alegria', 'nostalgia'],
        }),
      )
    })
  })

  it('opens Privacy modal in draft mode from the interactive pill and sends privacy on create', async () => {
    const user = userEvent.setup()

    renderWithProviders(
      <MemoryComposerModal
        open
        mode="create"
        folderOptions={folderOptions}
        defaultFolderId={viajesFolder.id}
        onClose={vi.fn()}
        onSaved={vi.fn()}
      />,
    )

    const privacyPill = screen.getByRole('button', {
      name: memoriesCopy.composer.privacyButtonAria('Heredado · 5'),
    })
    expect(privacyPill).toHaveTextContent('Heredado · 5')

    await user.click(privacyPill)

    const privacyDialog = screen.getByRole('dialog', {
      name: memoriesCopy.privacyModal.draftTitle,
    })
    const viewGroup = within(privacyDialog).getByRole('radiogroup', {
      name: memoriesCopy.privacyModal.viewHeading,
    })
    await user.click(within(viewGroup).getByRole('radio', { name: /Solo yo/i }))
    await user.click(
      within(privacyDialog).getByRole('button', { name: memoriesCopy.privacyModal.done }),
    )

    expect(
      screen.getByRole('button', {
        name: memoriesCopy.composer.privacyButtonAria(memoriesCopy.composer.privacyPillOnlyMe),
      }),
    ).toBeInTheDocument()

    await user.type(screen.getByLabelText(memoriesCopy.composer.titleAriaLabel), 'Solo mío')
    await user.click(screen.getByRole('button', { name: memoriesCopy.composer.submitCreate }))

    await waitFor(() => {
      expect(createMemoryActionMock).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Solo mío',
          privacy: {
            viewMode: 'only_me',
            uploadMode: 'only_me',
            viewGrants: [],
            uploadGrants: [],
            public: false,
          },
        }),
      )
    })
  })
})

describe('MentionPickerPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    searchMentionPersonsActionMock.mockResolvedValue(
      success([
        { id: 'p-1', displayName: 'Lucía Gómez', avatarUrl: null },
        { id: 'p-2', displayName: 'Mateo Silva', avatarUrl: null },
      ]),
    )
  })

  it('renders selected persons in a compact horizontal strip with individual remove buttons while keeping search results visible', async () => {
    const user = userEvent.setup()
    const carmen: PersonChoice = { id: 'p-3', displayName: 'Carmen Díaz', avatarUrl: null }
    const diego: PersonChoice = { id: 'p-4', displayName: 'Diego Ruiz', avatarUrl: null }
    const selected: PersonChoice[] = [carmen, diego]
    const onToggle = vi.fn()

    renderWithProviders(
      <MentionPickerPanel selectedPersons={selected} onToggle={onToggle} onCreated={vi.fn()} />,
    )

    const selectedList = screen.getByRole('list', {
      name: memoriesCopy.composer.personsSelectedListLabel(2),
    })
    expect(selectedList.className).toContain('flex-nowrap')
    expect(selectedList.className).toContain('overflow-x-auto')
    expect(selectedList.className).toContain('max-h-9')

    const items = within(selectedList).getAllByRole('listitem')
    expect(items).toHaveLength(2)

    await waitFor(() => {
      expect(screen.getByText('Lucía Gómez')).toBeInTheDocument()
      expect(screen.getByText('Mateo Silva')).toBeInTheDocument()
    })

    await user.click(
      within(selectedList).getByRole('button', {
        name: memoriesCopy.composer.removeChip('Carmen Díaz'),
      }),
    )
    expect(onToggle).toHaveBeenCalledWith(carmen)
  })
})
