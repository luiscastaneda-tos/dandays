import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { success } from '@/lib/action-result'
import type { CurrentProfile } from '@/lib/api/me'
import { appCopy } from '@/lib/app-copy'
import { routes } from '@/lib/routes'
import { personsCopy } from '@/features/persons/copy'
import type { PersonItem, PersonRelationItem, TagItem } from '@/features/persons/types'
import { ProfileProvider } from '@/providers/ProfileProvider'
import { ToastProvider } from '@/providers/ToastProvider'

const {
  routerMock,
  deletePersonActionMock,
  sendEmailInvitationActionMock,
  listPersonsForRelationActionMock,
  createPersonRelationActionMock,
  deletePersonRelationActionMock,
} = vi.hoisted(() => ({
  routerMock: {
    replace: vi.fn(),
    refresh: vi.fn(),
  },
  deletePersonActionMock: vi.fn(),
  sendEmailInvitationActionMock: vi.fn(),
  listPersonsForRelationActionMock: vi.fn(),
  createPersonRelationActionMock: vi.fn(),
  deletePersonRelationActionMock: vi.fn(),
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

vi.mock('@/features/persons/link-actions', () => ({
  sendLinkRequestForPersonAction: vi.fn(),
  sendEmailInvitationAction: sendEmailInvitationActionMock,
  cancelLinkRequestAction: vi.fn(),
}))

vi.mock('@/features/persons/relation-actions', () => ({
  listPersonRelationsAction: vi.fn(),
  createPersonRelationAction: createPersonRelationActionMock,
  updatePersonRelationAction: vi.fn(),
  deletePersonRelationAction: deletePersonRelationActionMock,
  listPersonsForRelationAction: listPersonsForRelationActionMock,
}))

import { PersonProfileView } from '@/features/persons/components/PersonProfileView'

const tagFamilia: TagItem = {
  id: '33333333-3333-4333-8333-333333333333',
  name: 'familia',
  personCount: 1,
}

const unlinkedLupita: PersonItem = {
  id: '22222222-2222-4222-8222-222222222222',
  fullName: null,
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

const sampleProfile: CurrentProfile = {
  id: 'user-owner',
  username: 'ana.ruiz',
  displayName: 'Ana Ruiz',
  avatarUrl: null,
  createdAt: '2025-03-04T18:20:00.000Z',
  account: {
    id: 'acc-1',
    name: 'Ana Ruiz',
    plan: { key: 'free', name: 'Gratis' },
    storage: { usedBytes: 0, limitBytes: 1073741824 },
  },
}

beforeEach(() => {
  routerMock.replace.mockReset()
  routerMock.refresh.mockReset()
  deletePersonActionMock.mockReset()
  sendEmailInvitationActionMock.mockReset()
  listPersonsForRelationActionMock.mockReset()
  createPersonRelationActionMock.mockReset()
  deletePersonRelationActionMock.mockReset()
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

  it('passes personId when sending an email invitation from the person profile', async () => {
    const user = userEvent.setup()
    sendEmailInvitationActionMock.mockResolvedValueOnce(success('lupita@example.com'))

    render(
      <ProfileProvider profile={sampleProfile}>
        <ToastProvider dismissLabel={appCopy.toastDismiss} regionLabel={appCopy.toastRegion}>
          <PersonProfileView
            initialPerson={unlinkedLupita}
            initialTags={[tagFamilia]}
            initialMemories={{ items: [], counts: { all: 0, me: 0, them: 0 }, nextCursor: null }}
          />
        </ToastProvider>
      </ProfileProvider>,
    )

    await user.click(screen.getByRole('button', { name: personsCopy.profile.inviteByEmail }))
    await user.type(
      screen.getByLabelText(personsCopy.inviteEmailModal.emailLabel),
      'lupita@example.com',
    )
    await user.click(screen.getByRole('button', { name: personsCopy.inviteEmailModal.sendButton }))

    expect(sendEmailInvitationActionMock).toHaveBeenCalledWith(
      'lupita@example.com',
      unlinkedLupita.id,
    )
  })

  it('keeps existing edit, memory, and link/invite controls intact alongside private relations and mobile tabs', () => {
    render(
      <ProfileProvider profile={sampleProfile}>
        <ToastProvider dismissLabel={appCopy.toastDismiss} regionLabel={appCopy.toastRegion}>
          <PersonProfileView
            initialPerson={unlinkedLupita}
            initialTags={[tagFamilia]}
            initialMemories={{ items: [], counts: { all: 0, me: 0, them: 0 }, nextCursor: null }}
            initialRelations={[
              {
                relationId: '44444444-4444-4444-8444-444444444444',
                other: {
                  personId: '55555555-5555-4555-8555-555555555555',
                  nickname: 'Paty',
                  avatarUrl: null,
                  hasAccount: false,
                },
                kind: 'grandchild',
                form: 'f',
                inverseForm: 'f',
              },
            ]}
          />
        </ToastProvider>
      </ProfileProvider>,
    )

    expect(
      screen.getAllByRole('button', { name: personsCopy.profile.edit }).length,
    ).toBeGreaterThan(0)
    expect(
      screen.getByRole('link', { name: personsCopy.profile.newMemoryWith('Lupita') }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: personsCopy.profile.linkAccount }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: personsCopy.profile.inviteByEmail }),
    ).toBeInTheDocument()

    expect(screen.getByText(personsCopy.relations.title('Lupita'))).toBeInTheDocument()
    expect(screen.getByText('Paty')).toBeInTheDocument()

    expect(
      screen.getByRole('tab', { name: personsCopy.relations.mobileTabMemories(0) }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('tab', { name: personsCopy.relations.mobileTabDetails }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('tab', { name: personsCopy.relations.mobileTabRelations(1) }),
    ).toBeInTheDocument()
  })

  it('shows Nombre in details card when fullName is set and omits it when null', () => {
    const { rerender } = render(
      <ToastProvider dismissLabel={appCopy.toastDismiss} regionLabel={appCopy.toastRegion}>
        <PersonProfileView
          initialPerson={{ ...unlinkedLupita, fullName: 'Guadalupe Ruiz' }}
          initialTags={[tagFamilia]}
          initialMemories={{ items: [], counts: { all: 0, me: 0, them: 0 }, nextCursor: null }}
        />
      </ToastProvider>,
    )

    expect(screen.getByText(personsCopy.profile.labelFullName)).toBeInTheDocument()
    expect(screen.getByText('Guadalupe Ruiz')).toBeInTheDocument()

    rerender(
      <ToastProvider dismissLabel={appCopy.toastDismiss} regionLabel={appCopy.toastRegion}>
        <PersonProfileView
          initialPerson={unlinkedLupita}
          initialTags={[tagFamilia]}
          initialMemories={{ items: [], counts: { all: 0, me: 0, them: 0 }, nextCursor: null }}
        />
      </ToastProvider>,
    )

    expect(screen.queryByText(personsCopy.profile.labelFullName)).not.toBeInTheDocument()
  })

  it('switches main column to Red de Lupita, shares state with sidebar, and expands top-5 list on +N', async () => {
    const user = userEvent.setup()
    const initialRelations: PersonRelationItem[] = Array.from({ length: 14 }, (_, index) => ({
      relationId: `rel-${String(index)}`,
      other: {
        personId: `person-${String(index)}`,
        nickname: `Contacto ${String(index + 1)}`,
        avatarUrl: null,
        hasAccount: false,
      },
      kind: 'friend',
      form: 'n',
      inverseForm: 'n',
    }))
    const newPerson: PersonItem = {
      ...unlinkedLupita,
      id: '99999999-9999-4999-8999-999999999999',
      nickname: 'Camila',
      displayName: 'Camila',
      relationship: 'Prima',
      tags: [],
    }
    const createdRelation: PersonRelationItem = {
      relationId: 'rel-camila',
      other: {
        personId: newPerson.id,
        nickname: 'Camila',
        avatarUrl: null,
        hasAccount: false,
      },
      kind: 'cousin',
      form: 'f',
      inverseForm: 'f',
    }
    listPersonsForRelationActionMock.mockResolvedValueOnce(
      success({ items: [unlinkedLupita, newPerson], hasMore: false }),
    )
    createPersonRelationActionMock.mockResolvedValueOnce(
      success({ status: 'created', relation: createdRelation }),
    )

    render(
      <ProfileProvider profile={sampleProfile}>
        <ToastProvider dismissLabel={appCopy.toastDismiss} regionLabel={appCopy.toastRegion}>
          <PersonProfileView
            initialPerson={unlinkedLupita}
            initialTags={[tagFamilia]}
            initialMemories={{ items: [], counts: { all: 0, me: 0, them: 0 }, nextCursor: null }}
            initialRelations={initialRelations}
          />
        </ToastProvider>
      </ProfileProvider>,
    )

    expect(screen.getByText('Contacto 1')).toBeInTheDocument()
    expect(screen.queryByText('Contacto 6')).not.toBeInTheDocument()

    const networkTab = screen.getByRole('tab', {
      name: personsCopy.relations.networkTabTitle('Lupita'),
    })
    await user.click(networkTab)

    expect(screen.getByRole('heading', { name: /Red de Lupita/i })).toBeInTheDocument()
    expect(
      screen.getByRole('img', { name: personsCopy.relations.graphAriaLabel('Lupita') }),
    ).toBeInTheDocument()

    const overflowButton = screen.getByRole('button', {
      name: personsCopy.relations.graphMoreAriaLabel(2),
    })
    await user.click(overflowButton)
    expect(screen.getByText('Contacto 14')).toBeInTheDocument()

    const addButtons = screen.getAllByRole('button', { name: personsCopy.relations.addButton })
    await user.click(addButtons[0]!)
    await user.click(await screen.findByRole('button', { name: /Camila/i }))
    await user.click(screen.getByRole('radio', { name: 'Prima' }))
    await user.click(screen.getByRole('button', { name: personsCopy.relations.modalSave }))

    expect(
      await screen.findByRole('tab', { name: personsCopy.relations.mobileTabRelations(15) }),
    ).toBeInTheDocument()
    expect(screen.getByText('Camila')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: personsCopy.relations.graphMoreAriaLabel(3) }),
    ).toBeInTheDocument()
  })
})
