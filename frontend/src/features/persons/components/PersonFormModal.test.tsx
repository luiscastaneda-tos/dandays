import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Button } from '@/components/atoms/Button'
import { success } from '@/lib/action-result'
import { appCopy } from '@/lib/app-copy'
import { personsCopy } from '@/features/persons/copy'
import type { PersonItem, TagItem } from '@/features/persons/types'
import { LinkRequestModalProvider } from '@/providers/LinkRequestModalProvider'
import { NotificationsProvider } from '@/providers/NotificationsProvider'
import {
  PersonQuickCreateProvider,
  usePersonQuickCreate,
} from '@/providers/PersonQuickCreateProvider'
import { ToastProvider } from '@/providers/ToastProvider'

const { createPersonActionMock, listTagsActionMock } = vi.hoisted(() => ({
  createPersonActionMock: vi.fn(),
  listTagsActionMock: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    replace: vi.fn(),
    refresh: vi.fn(),
  }),
}))

vi.mock('@/features/persons/actions', () => ({
  createPersonAction: createPersonActionMock,
  updatePersonAction: vi.fn(),
  deletePersonAction: vi.fn(),
  requestPersonAvatarUploadAction: vi.fn(),
  searchUsersAction: vi.fn(),
}))

vi.mock('@/features/persons/tag-actions', () => ({
  listTagsAction: listTagsActionMock,
  createTagAction: vi.fn(),
  renameTagAction: vi.fn(),
  deleteTagAction: vi.fn(),
}))

import { GlobalCreatePersonDialog } from '@/features/persons/components/GlobalCreatePersonDialog'
import { PersonFormModal } from '@/features/persons/components/PersonFormModal'

const tagFamilia: TagItem = {
  id: '33333333-3333-4333-8333-333333333333',
  name: 'familia',
  personCount: 1,
}

const createdPerson: PersonItem = {
  id: '55555555-5555-4555-8555-555555555555',
  nickname: 'Tía Ana',
  relationship: 'Tía',
  birthday: null,
  lifeStatus: 'unknown',
  phone: null,
  email: null,
  displayName: 'Tía Ana',
  avatarUrl: null,
  hasCustomAvatar: false,
  linkedUser: null,
  pendingLink: null,
  tags: [],
  createdAt: '2026-01-14T12:00:00.000Z',
  updatedAt: '2026-01-14T12:00:00.000Z',
}

function QuickCreateTrigger({ onCreated }: { onCreated: (id: string) => void }) {
  const { requestPersonCreation } = usePersonQuickCreate()
  return (
    <Button onClick={() => requestPersonCreation((person) => onCreated(person.id))}>
      Abrir rápido
    </Button>
  )
}

beforeEach(() => {
  createPersonActionMock.mockReset()
  listTagsActionMock.mockReset()
  listTagsActionMock.mockResolvedValue(success([tagFamilia]))
})

describe('PersonFormModal', () => {
  it('renders all fields and tabs by default (full variant)', () => {
    render(
      <NotificationsProvider fetchUnreadCount={() => Promise.resolve(0)}>
        <LinkRequestModalProvider>
          <ToastProvider dismissLabel={appCopy.toastDismiss} regionLabel={appCopy.toastRegion}>
            <PersonFormModal
              open
              mode="create"
              tags={[tagFamilia]}
              onClose={vi.fn()}
              onSaved={vi.fn()}
              onTagCreated={vi.fn()}
            />
          </ToastProvider>
        </LinkRequestModalProvider>
      </NotificationsProvider>,
    )

    expect(screen.getByRole('tab', { name: personsCopy.form.tabSearch })).toBeInTheDocument()
    expect(screen.getByLabelText(/Apodo/)).toBeInTheDocument()
    expect(screen.getByLabelText(personsCopy.form.relationship)).toBeInTheDocument()
    expect(screen.getByLabelText(personsCopy.form.birthday)).toBeInTheDocument()
    expect(screen.getByLabelText(personsCopy.form.lifeStatus)).toBeInTheDocument()
    expect(screen.getByLabelText(personsCopy.form.phone)).toBeInTheDocument()
    expect(screen.getByLabelText(personsCopy.form.email)).toBeInTheDocument()
    expect(screen.getByText(personsCopy.form.tags)).toBeInTheDocument()
  })

  it('renders only avatar, nickname, and relationship in short variant and submits cleanly', async () => {
    const user = userEvent.setup()
    const onSaved = vi.fn()
    const onClose = vi.fn()
    createPersonActionMock.mockResolvedValueOnce(success(createdPerson))

    render(
      <ToastProvider dismissLabel={appCopy.toastDismiss} regionLabel={appCopy.toastRegion}>
        <PersonFormModal
          open
          mode="create"
          variant="short"
          tags={[tagFamilia]}
          onClose={onClose}
          onSaved={onSaved}
          onTagCreated={vi.fn()}
        />
      </ToastProvider>,
    )

    expect(screen.queryByRole('tab', { name: personsCopy.form.tabSearch })).not.toBeInTheDocument()
    expect(screen.getByLabelText(personsCopy.form.photoUpload)).toBeInTheDocument()
    expect(screen.getByLabelText(/Apodo/)).toBeInTheDocument()
    expect(screen.getByLabelText(personsCopy.form.relationship)).toBeInTheDocument()
    expect(screen.queryByLabelText(personsCopy.form.birthday)).not.toBeInTheDocument()
    expect(screen.queryByLabelText(personsCopy.form.lifeStatus)).not.toBeInTheDocument()
    expect(screen.queryByLabelText(personsCopy.form.phone)).not.toBeInTheDocument()
    expect(screen.queryByLabelText(personsCopy.form.email)).not.toBeInTheDocument()
    expect(screen.queryByText(personsCopy.form.tags)).not.toBeInTheDocument()

    await user.type(screen.getByLabelText(/Apodo/), 'Tía Ana')
    await user.type(screen.getByLabelText(personsCopy.form.relationship), 'Tía')
    await user.click(screen.getByRole('button', { name: personsCopy.form.addSubmit }))

    await waitFor(() => {
      expect(createPersonActionMock).toHaveBeenCalledWith({
        nickname: 'Tía Ana',
        relationship: 'Tía',
        birthday: '',
        lifeStatus: 'unknown',
        phone: '',
        email: '',
        avatarPath: null,
        tagIds: [],
      })
    })
    expect(onSaved).toHaveBeenCalledWith(createdPerson)
    expect(onClose).toHaveBeenCalled()
  })

  it('passes variant="short" from GlobalCreatePersonDialog', async () => {
    const user = userEvent.setup()
    const onCreated = vi.fn()

    render(
      <ToastProvider dismissLabel={appCopy.toastDismiss} regionLabel={appCopy.toastRegion}>
        <PersonQuickCreateProvider dialog={<GlobalCreatePersonDialog />}>
          <QuickCreateTrigger onCreated={onCreated} />
        </PersonQuickCreateProvider>
      </ToastProvider>,
    )

    await user.click(screen.getByRole('button', { name: 'Abrir rápido' }))

    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByLabelText(/Apodo/)).toBeInTheDocument()
    expect(screen.getByLabelText(personsCopy.form.relationship)).toBeInTheDocument()
    expect(screen.queryByLabelText(personsCopy.form.birthday)).not.toBeInTheDocument()
    expect(screen.queryByLabelText(personsCopy.form.email)).not.toBeInTheDocument()
    expect(screen.queryByRole('tab', { name: personsCopy.form.tabSearch })).not.toBeInTheDocument()
  })
})
