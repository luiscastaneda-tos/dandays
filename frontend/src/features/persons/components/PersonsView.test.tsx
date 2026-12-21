import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { success } from '@/lib/action-result'
import { appCopy } from '@/lib/app-copy'
import { personsCopy } from '@/features/persons/copy'
import type { PersonItem, PersonsListData, TagItem } from '@/features/persons/types'
import { LinkRequestModalProvider } from '@/providers/LinkRequestModalProvider'
import { NotificationsProvider } from '@/providers/NotificationsProvider'
import { ToastProvider } from '@/providers/ToastProvider'

const { routerMock, listPersonsPageActionMock } = vi.hoisted(() => ({
  routerMock: {
    replace: vi.fn(),
    refresh: vi.fn(),
  },
  listPersonsPageActionMock: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => routerMock,
}))

vi.mock('@/features/persons/actions', () => ({
  listPersonsPageAction: listPersonsPageActionMock,
  createPersonAction: vi.fn(),
  updatePersonAction: vi.fn(),
  deletePersonAction: vi.fn(),
  requestPersonAvatarUploadAction: vi.fn(),
  searchUsersAction: vi.fn(),
}))

vi.mock('@/features/persons/tag-actions', () => ({
  createTagAction: vi.fn(),
  renameTagAction: vi.fn(),
  deleteTagAction: vi.fn(),
}))

import { PersonsView } from '@/features/persons/components/PersonsView'

const tagFamilia: TagItem = {
  id: '33333333-3333-4333-8333-333333333333',
  name: 'familia',
  personCount: 2,
}

const personDiego: PersonItem = {
  id: '11111111-1111-4111-8111-111111111111',
  nickname: 'Diego',
  relationship: 'Hermano',
  birthday: '1998-04-18',
  lifeStatus: 'unknown',
  phone: null,
  email: null,
  displayName: 'Diego',
  avatarUrl: null,
  hasCustomAvatar: false,
  linkedUser: {
    id: 'user-diego',
    username: 'diegomtz',
    displayName: 'Diego Martínez',
    avatarUrl: null,
  },
  pendingLink: null,
  tags: [{ id: tagFamilia.id, name: 'familia' }],
  createdAt: '2026-01-12T12:00:00.000Z',
  updatedAt: '2026-01-12T12:00:00.000Z',
}

const personFirulais: PersonItem = {
  id: '22222222-2222-4222-8222-222222222222',
  nickname: 'Firulais',
  relationship: 'Mascota',
  birthday: null,
  lifeStatus: 'unknown',
  phone: null,
  email: null,
  displayName: 'Firulais',
  avatarUrl: null,
  hasCustomAvatar: false,
  linkedUser: null,
  pendingLink: null,
  tags: [{ id: tagFamilia.id, name: 'familia' }],
  createdAt: '2026-01-10T12:00:00.000Z',
  updatedAt: '2026-01-10T12:00:00.000Z',
}

function renderView(persons: PersonsListData | null, status: 'ok' | 'error' = 'ok') {
  return render(
    <NotificationsProvider fetchUnreadCount={() => Promise.resolve(0)}>
      <LinkRequestModalProvider>
        <ToastProvider dismissLabel={appCopy.toastDismiss} regionLabel={appCopy.toastRegion}>
          <PersonsView
            initialStatus={status}
            initialPersons={persons}
            initialTags={[tagFamilia]}
            filters={{ q: '', tagId: '', account: 'all' }}
          />
        </ToastProvider>
      </LinkRequestModalProvider>
    </NotificationsProvider>,
  )
}

beforeEach(() => {
  routerMock.replace.mockReset()
  routerMock.refresh.mockReset()
  listPersonsPageActionMock.mockReset()
})

describe('PersonsView', () => {
  it('renders empty state when the account has no persons yet', () => {
    renderView({
      items: [],
      nextCursor: null,
      summary: { total: 0, linked: 0, unlinked: 0 },
    })

    expect(screen.getByText(personsCopy.states.emptyTitle)).toBeInTheDocument()
  })

  it('renders person cards, updates URL filters, and appends the next page on load more', async () => {
    const user = userEvent.setup()
    listPersonsPageActionMock.mockResolvedValueOnce(
      success({
        items: [personFirulais],
        nextCursor: null,
        summary: { total: 2, linked: 1, unlinked: 1 },
      }),
    )

    renderView({
      items: [personDiego],
      nextCursor: personDiego.id,
      summary: { total: 2, linked: 1, unlinked: 1 },
    })

    expect(screen.getByText('Diego')).toBeInTheDocument()
    expect(screen.getByText('@diegomtz')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Con cuenta/ }))
    expect(routerMock.replace).toHaveBeenCalledWith('/personas?cuenta=con-cuenta')

    await user.click(screen.getByRole('button', { name: personsCopy.card.loadMore }))
    expect(await screen.findByText('Firulais')).toBeInTheDocument()
    expect(screen.getByText(personsCopy.card.unlinkedBadge)).toBeInTheDocument()
  })

  it('opens the Add Person modal and switches to the Search in Dandays tab', async () => {
    const user = userEvent.setup()
    renderView({
      items: [personDiego],
      nextCursor: null,
      summary: { total: 1, linked: 1, unlinked: 0 },
    })

    await user.click(screen.getByRole('button', { name: personsCopy.header.addPerson }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: personsCopy.form.tabSearch }))
    expect(screen.getByText(personsCopy.userSearch.hint)).toBeInTheDocument()
  })

  it('syncs the search input immediately when URL filters reset externally without hijacking navigation', () => {
    const data: PersonsListData = {
      items: [personDiego],
      nextCursor: null,
      summary: { total: 1, linked: 1, unlinked: 0 },
    }
    const { rerender } = render(
      <ToastProvider dismissLabel={appCopy.toastDismiss} regionLabel={appCopy.toastRegion}>
        <PersonsView
          initialStatus="ok"
          initialPersons={data}
          initialTags={[tagFamilia]}
          filters={{ q: 'diego', tagId: '', account: 'all' }}
        />
      </ToastProvider>,
    )

    const input = screen.getByRole('searchbox', { name: personsCopy.filters.searchLabel })
    expect(input).toHaveValue('diego')

    rerender(
      <ToastProvider dismissLabel={appCopy.toastDismiss} regionLabel={appCopy.toastRegion}>
        <PersonsView
          initialStatus="ok"
          initialPersons={data}
          initialTags={[tagFamilia]}
          filters={{ q: '', tagId: '', account: 'all' }}
        />
      </ToastProvider>,
    )

    expect(input).toHaveValue('')
    expect(routerMock.replace).not.toHaveBeenCalled()
  })
})
