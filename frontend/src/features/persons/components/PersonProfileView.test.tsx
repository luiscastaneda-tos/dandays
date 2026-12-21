import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { success } from '@/lib/action-result'
import { appCopy } from '@/lib/app-copy'
import { routes } from '@/lib/routes'
import { personsCopy } from '@/features/persons/copy'
import type { PersonItem, TagItem } from '@/features/persons/types'
import { ToastProvider } from '@/providers/ToastProvider'

const { routerMock, deletePersonActionMock } = vi.hoisted(() => ({
  routerMock: {
    replace: vi.fn(),
    refresh: vi.fn(),
  },
  deletePersonActionMock: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => routerMock,
}))

vi.mock('@/features/persons/actions', () => ({
  createPersonAction: vi.fn(),
  updatePersonAction: vi.fn(),
  deletePersonAction: deletePersonActionMock,
  requestPersonAvatarUploadAction: vi.fn(),
  searchUsersAction: vi.fn(),
  listPersonsPageAction: vi.fn(),
  listPersonMemoriesAction: vi.fn(),
}))

vi.mock('@/features/persons/tag-actions', () => ({
  createTagAction: vi.fn(),
  renameTagAction: vi.fn(),
  deleteTagAction: vi.fn(),
}))

import { PersonProfileView } from '@/features/persons/components/PersonProfileView'

const tagFamilia: TagItem = {
  id: '33333333-3333-4333-8333-333333333333',
  name: 'familia',
  personCount: 1,
}

const unlinkedLupita: PersonItem = {
  id: '22222222-2222-4222-8222-222222222222',
  nickname: 'Lupita',
  relationship: 'Abuela',
  birthday: '1950-02-02',
  lifeStatus: 'unknown',
  phone: null,
  email: null,
  displayName: 'Lupita',
  avatarUrl: null,
  hasCustomAvatar: false,
  linkedUser: null,
  pendingLink: null,
  tags: [{ id: tagFamilia.id, name: 'familia' }],
  createdAt: '2026-01-12T12:00:00.000Z',
  updatedAt: '2026-01-12T12:00:00.000Z',
}

beforeEach(() => {
  routerMock.replace.mockReset()
  routerMock.refresh.mockReset()
  deletePersonActionMock.mockReset()
})

describe('PersonProfileView', () => {
  it('renders details, timezone-safe birthday, empty memories state, and supports deleting via edit modal', async () => {
    const user = userEvent.setup()
    deletePersonActionMock.mockResolvedValueOnce(success(null))

    render(
      <ToastProvider dismissLabel={appCopy.toastDismiss} regionLabel={appCopy.toastRegion}>
        <PersonProfileView
          initialPerson={unlinkedLupita}
          initialTags={[tagFamilia]}
          initialMemories={{ items: [], counts: { all: 0, me: 0, them: 0 }, nextCursor: null }}
        />
      </ToastProvider>,
    )

    expect(screen.getByRole('heading', { name: 'Lupita' })).toBeInTheDocument()
    expect(screen.getByText('2 de febrero de 1950')).toBeInTheDocument()
    expect(screen.getByText('12 ene 2026')).toBeInTheDocument()
    expect(screen.getByText(personsCopy.profile.memoriesEmptyTitle('Lupita'))).toBeInTheDocument()

    const editButtons = screen.getAllByRole('button', { name: personsCopy.profile.edit })
    await user.click(editButtons[0]!)
    await user.click(screen.getByRole('button', { name: personsCopy.form.removePerson }))
    await user.click(screen.getByRole('button', { name: personsCopy.form.confirmRemoveAction }))

    expect(deletePersonActionMock).toHaveBeenCalledWith(unlinkedLupita.id)
    expect(routerMock.replace).toHaveBeenCalledWith(routes.persons)
  })
})
