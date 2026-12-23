import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { failure, success } from '@/lib/action-result'
import { appCopy } from '@/lib/app-copy'
import { personsCopy } from '@/features/persons/copy'
import type { PersonItem, PersonRelationItem } from '@/features/persons/types'
import { ToastProvider } from '@/providers/ToastProvider'

const {
  routerMock,
  listPersonRelationsActionMock,
  createPersonRelationActionMock,
  updatePersonRelationActionMock,
  deletePersonRelationActionMock,
  listPersonsForRelationActionMock,
} = vi.hoisted(() => ({
  routerMock: {
    replace: vi.fn(),
    refresh: vi.fn(),
  },
  listPersonRelationsActionMock: vi.fn(),
  createPersonRelationActionMock: vi.fn(),
  updatePersonRelationActionMock: vi.fn(),
  deletePersonRelationActionMock: vi.fn(),
  listPersonsForRelationActionMock: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => routerMock,
}))

vi.mock('@/features/persons/relation-actions', () => ({
  listPersonRelationsAction: listPersonRelationsActionMock,
  createPersonRelationAction: createPersonRelationActionMock,
  updatePersonRelationAction: updatePersonRelationActionMock,
  deletePersonRelationAction: deletePersonRelationActionMock,
  listPersonsForRelationAction: listPersonsForRelationActionMock,
}))

vi.mock('@/features/persons/actions', () => ({
  createPersonAction: vi.fn(),
  updatePersonAction: vi.fn(),
  deletePersonAction: vi.fn(),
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

import { PersonRelationsCard } from '@/features/persons/components/PersonRelationsCard'
import { PersonRelationsModals } from '@/features/persons/components/PersonRelationsModals'
import { usePersonRelations } from '@/features/persons/hooks/usePersonRelations'

const PATY_ID = '11111111-1111-4111-8111-111111111111'
const ARMANDO_ID = '22222222-2222-4222-8222-222222222222'
const ROCIO_ID = '33333333-3333-4333-8333-333333333333'

function makePerson(
  id: string,
  displayName: string,
  relationship: string | null = null,
  fullName: string | null = null,
): PersonItem {
  return {
    id,
    fullName,
    nickname: displayName,
    relationship,
    birthday: null,
    lifeStatus: 'unknown',
    phone: null,
    email: null,
    displayName,
    avatarUrl: null,
    hasCustomAvatar: false,
    linkedUser: null,
    pendingLink: null,
    tags: [],
    createdAt: '2026-01-10T10:00:00.000Z',
    updatedAt: '2026-01-10T10:00:00.000Z',
  }
}

const armandoRelation: PersonRelationItem = {
  relationId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  other: {
    personId: ARMANDO_ID,
    nickname: 'Armando',
    avatarUrl: null,
    hasAccount: true,
  },
  kind: 'parent',
  form: 'm',
  inverseForm: 'f',
}

const rocioRelation: PersonRelationItem = {
  relationId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  other: {
    personId: ROCIO_ID,
    nickname: 'Rocío',
    avatarUrl: null,
    hasAccount: false,
  },
  kind: 'friend',
  form: 'f',
  inverseForm: 'f',
}

function makeRelations(count: number): PersonRelationItem[] {
  return Array.from({ length: count }, (_, index) => ({
    relationId: `rel-${String(index)}`,
    other: {
      personId: `other-${String(index)}`,
      nickname: `Persona ${String(index + 1)}`,
      avatarUrl: null,
      hasAccount: false,
    },
    kind: 'friend' as const,
    form: 'n' as const,
    inverseForm: 'n' as const,
  }))
}

function PersonRelationsCardHarness(props: {
  initialRelations?: PersonRelationItem[]
  initialError?: boolean
  allPersons?: PersonItem[]
}) {
  const relations = usePersonRelations({
    personId: PATY_ID,
    initialRelations: props.initialRelations ?? [],
    initialError: props.initialError,
  })

  return (
    <>
      <PersonRelationsCard
        personId={PATY_ID}
        personName="Paty"
        personAvatarUrl={null}
        relations={relations}
      />
      <PersonRelationsModals
        personId={PATY_ID}
        personName="Paty"
        personAvatarUrl={null}
        allPersons={props.allPersons}
        relations={relations}
      />
    </>
  )
}

function renderCard(props: {
  initialRelations?: PersonRelationItem[]
  initialError?: boolean
  allPersons?: PersonItem[]
}) {
  return render(
    <ToastProvider dismissLabel={appCopy.toastDismiss} regionLabel={appCopy.toastRegion}>
      <PersonRelationsCardHarness
        initialRelations={props.initialRelations}
        initialError={props.initialError}
        allPersons={props.allPersons}
      />
    </ToastProvider>,
  )
}

beforeEach(() => {
  window.localStorage.clear()
  routerMock.replace.mockReset()
  routerMock.refresh.mockReset()
  listPersonRelationsActionMock.mockReset()
  createPersonRelationActionMock.mockReset()
  updatePersonRelationActionMock.mockReset()
  deletePersonRelationActionMock.mockReset()
  listPersonsForRelationActionMock.mockReset()
})

describe('PersonRelationsCard', () => {
  it('renders empty state and privacy note when there are no relations', () => {
    renderCard({ initialRelations: [] })

    expect(screen.getByText(personsCopy.relations.emptyTitle('Paty'))).toBeInTheDocument()
    expect(screen.getByText(personsCopy.relations.privacyNote)).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: personsCopy.relations.addButton }),
    ).toBeInTheDocument()
  })

  it('shows only first 5 relations initially with Ver más/Ver menos and toggles Lista/Red +N', async () => {
    const user = userEvent.setup()
    renderCard({ initialRelations: makeRelations(9) })

    expect(screen.getByText('Persona 1')).toBeInTheDocument()
    expect(screen.getByText('Persona 5')).toBeInTheDocument()
    expect(screen.queryByText('Persona 6')).not.toBeInTheDocument()
    expect(screen.queryByText('Persona 9')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: personsCopy.relations.showMoreList(4) }))

    expect(screen.getByText('Persona 9')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: personsCopy.relations.showLessList }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: personsCopy.relations.showLessList }))
    expect(screen.queryByText('Persona 9')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: personsCopy.relations.viewGraph }))

    expect(
      screen.getByRole('img', { name: personsCopy.relations.graphAriaLabel('Paty') }),
    ).toBeInTheDocument()
    const moreButton = screen.getByRole('button', {
      name: personsCopy.relations.graphMoreAriaLabel(2),
    })
    expect(moreButton).toBeInTheDocument()

    await user.click(moreButton)
    expect(screen.getByText('Persona 5')).toBeInTheDocument()
  })

  it('preserves group headers when slicing the first 5 relations across groups', async () => {
    const user = userEvent.setup()
    const familyItems: PersonRelationItem[] = Array.from({ length: 3 }, (_, index) => ({
      relationId: `fam-${String(index)}`,
      other: {
        personId: `fam-person-${String(index)}`,
        nickname: `Familiar ${String(index + 1)}`,
        avatarUrl: null,
        hasAccount: false,
      },
      kind: 'sibling',
      form: 'n',
      inverseForm: 'n',
    }))
    const friendItems = makeRelations(4)

    renderCard({ initialRelations: [...familyItems, ...friendItems] })

    expect(screen.getByText('Familia')).toBeInTheDocument()
    expect(screen.getByText('Amistades')).toBeInTheDocument()
    expect(screen.getByText('Familiar 3')).toBeInTheDocument()
    expect(screen.getByText('Persona 2')).toBeInTheDocument()
    expect(screen.queryByText('Persona 3')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: personsCopy.relations.showMoreList(2) }))
    expect(screen.getByText('Persona 4')).toBeInTheDocument()
  })

  it('adds a relation with live inverse preview and saves it', async () => {
    const user = userEvent.setup()
    listPersonsForRelationActionMock.mockResolvedValueOnce(
      success({
        items: [makePerson(PATY_ID, 'Paty'), makePerson(ARMANDO_ID, 'Armando', 'Tío')],
        hasMore: false,
      }),
    )
    createPersonRelationActionMock.mockResolvedValueOnce(
      success({ status: 'created', relation: armandoRelation }),
    )

    renderCard({ initialRelations: [] })

    await user.click(screen.getByRole('button', { name: personsCopy.relations.addButton }))
    const armandoBtn = await screen.findByRole('button', { name: /Armando/i })
    await user.click(armandoBtn)

    await user.click(screen.getByRole('radio', { name: 'Papá' }))
    expect(screen.getByText('Armando es papá de Paty')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Hija' }))
    await user.click(screen.getByRole('button', { name: personsCopy.relations.modalSave }))

    expect(createPersonRelationActionMock).toHaveBeenCalledWith(PATY_ID, {
      relatedPersonId: ARMANDO_ID,
      kind: 'parent',
      form: 'm',
      inverseForm: 'f',
    })
    expect(await screen.findByText('Armando')).toBeInTheDocument()
    expect(screen.getByText('Paty aparece como «hija»')).toBeInTheDocument()
  })

  it('handles PERSON_RELATION_EXISTS conflict cleanly by offering to edit', async () => {
    const user = userEvent.setup()
    listPersonsForRelationActionMock.mockResolvedValueOnce(
      success({
        items: [
          makePerson(PATY_ID, 'Paty'),
          makePerson(ARMANDO_ID, 'Armando'),
          makePerson(ROCIO_ID, 'Rocío'),
        ],
        hasMore: false,
      }),
    )
    createPersonRelationActionMock.mockResolvedValueOnce(
      success({ status: 'exists', relationId: armandoRelation.relationId }),
    )

    renderCard({ initialRelations: [armandoRelation] })

    await user.click(screen.getByRole('button', { name: personsCopy.relations.addButton }))

    const editExistingButtons = await screen.findAllByRole('button', {
      name: personsCopy.relations.modalEditExisting,
    })
    expect(editExistingButtons).toHaveLength(1)

    await user.click(screen.getByRole('button', { name: /Rocío/i }))
    await user.click(screen.getByRole('radio', { name: 'Amiga' }))
    await user.click(screen.getByRole('button', { name: personsCopy.relations.modalSave }))

    expect(
      await screen.findByText(personsCopy.relations.modalConflictBanner('Paty', 'Rocío')),
    ).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: personsCopy.relations.modalConflictEditAction }),
    )
    expect(
      screen.getByRole('heading', { name: personsCopy.relations.modalEditTitle }),
    ).toBeInTheDocument()
  })

  it('edits and deletes an existing relation', async () => {
    const user = userEvent.setup()
    const updatedRocio: PersonRelationItem = {
      ...rocioRelation,
      kind: 'coworker',
      form: 'f',
      inverseForm: 'f',
    }
    updatePersonRelationActionMock.mockResolvedValueOnce(success(updatedRocio))
    deletePersonRelationActionMock.mockResolvedValueOnce(success(null))

    renderCard({ initialRelations: [rocioRelation] })

    await user.click(
      screen.getByRole('button', { name: personsCopy.relations.menuTriggerLabel('Rocío') }),
    )
    await user.click(screen.getByRole('menuitem', { name: personsCopy.relations.editAction }))

    const dialog = screen.getByRole('dialog')
    await user.click(within(dialog).getByRole('radio', { name: 'Compañera' }))
    await user.click(within(dialog).getByRole('button', { name: personsCopy.relations.modalSave }))

    expect(updatePersonRelationActionMock).toHaveBeenCalledWith(
      PATY_ID,
      rocioRelation.relationId,
      expect.objectContaining({ kind: 'coworker', form: 'f' }),
    )
    expect(await screen.findByText('Compañera')).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: personsCopy.relations.menuTriggerLabel('Rocío') }),
    )
    await user.click(screen.getByRole('menuitem', { name: personsCopy.relations.removeAction }))
    await user.click(
      screen.getByRole('button', { name: personsCopy.relations.confirmDeleteAction }),
    )

    expect(deletePersonRelationActionMock).toHaveBeenCalledWith(
      PATY_ID,
      rocioRelation.relationId,
      ROCIO_ID,
    )
    expect(await screen.findByText(personsCopy.relations.emptyTitle('Paty'))).toBeInTheDocument()
  })

  it('shows error state and retries loading relations', async () => {
    const user = userEvent.setup()
    listPersonRelationsActionMock
      .mockResolvedValueOnce(failure(personsCopy.relations.loadFailed))
      .mockResolvedValueOnce(success({ items: [armandoRelation], count: 1 }))

    renderCard({ initialRelations: [], initialError: true })

    expect(screen.getByText(personsCopy.relations.loadErrorTitle)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: personsCopy.relations.retry }))
    expect(await screen.findByText(personsCopy.relations.loadErrorTitle)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: personsCopy.relations.retry }))
    expect(await screen.findByText('Armando')).toBeInTheDocument()
  })
})
