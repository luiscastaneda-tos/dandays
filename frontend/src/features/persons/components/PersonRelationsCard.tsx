'use client'

import NextLink from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useReducer } from 'react'
import { Avatar } from '@/components/atoms/Avatar'
import { avatarToneFor } from '@/components/atoms/avatar-tone'
import { Button } from '@/components/atoms/Button'
import { Chip } from '@/components/atoms/Chip'
import { LockIcon, NetworkIcon, PlusIcon } from '@/components/atoms/icons'
import { ConfirmDialog } from '@/components/molecules/ConfirmDialog'
import { DropdownMenu } from '@/components/molecules/DropdownMenu'
import { initialsOf } from '@/lib/initials'
import {
  getInverseRelationLabel,
  getRelationDefinition,
  getRelationLabel,
  PERSON_RELATION_GROUPS,
} from '@/lib/person-relations'
import { routes } from '@/lib/routes'
import { PersonRelationModal } from '@/features/persons/components/PersonRelationModal'
import { PersonRelationsGraph } from '@/features/persons/components/PersonRelationsGraph'
import { personsCopy } from '@/features/persons/copy'
import {
  createInitialPersonRelationsState,
  personRelationsReducer,
} from '@/features/persons/hooks/personRelations.reducer'
import {
  deletePersonRelationAction,
  listPersonRelationsAction,
} from '@/features/persons/relation-actions'
import { RELATION_GROUP_STYLES } from '@/features/persons/relation-styles'
import type { PersonItem, PersonRelationItem, TagItem } from '@/features/persons/types'
import { useToast } from '@/providers/ToastProvider'

const VIEW_MODE_STORAGE_KEY = 'dandays:person-relations-view'

type PersonRelationsCardProps = {
  personId: string
  personName: string
  personAvatarUrl: string | null
  initialRelations: PersonRelationItem[]
  initialError?: boolean
  allPersons?: PersonItem[]
  tags?: TagItem[]
  onCountChange?: (count: number) => void
}

export function PersonRelationsCard({
  personId,
  personName,
  personAvatarUrl,
  initialRelations,
  initialError = false,
  allPersons,
  tags = [],
  onCountChange,
}: PersonRelationsCardProps) {
  const router = useRouter()
  const toast = useToast()
  const { relations: copy } = personsCopy
  const [state, dispatch] = useReducer(
    personRelationsReducer,
    createInitialPersonRelationsState(initialRelations, initialError ? copy.loadErrorTitle : null),
  )

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(VIEW_MODE_STORAGE_KEY)
      if (saved === 'list' || saved === 'graph') {
        dispatch({ type: 'set_view_mode', viewMode: saved })
      }
    } catch {
      return
    }
  }, [])

  useEffect(() => {
    onCountChange?.(state.items.length)
  }, [onCountChange, state.items.length])

  function changeViewMode(nextMode: 'list' | 'graph') {
    dispatch({ type: 'set_view_mode', viewMode: nextMode })
    try {
      window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, nextMode)
    } catch {
      return
    }
  }

  async function handleRetry() {
    dispatch({ type: 'reload_start' })
    try {
      const res = await listPersonRelationsAction(personId)
      if (!res.ok) {
        dispatch({ type: 'reload_error', error: res.error.message })
        return
      }
      dispatch({ type: 'reload_success', items: res.data.items })
    } catch {
      dispatch({ type: 'reload_error', error: copy.loadErrorTitle })
    }
  }

  async function handleConfirmDelete() {
    if (state.modal?.type !== 'delete' || state.pending) {
      return
    }
    const target = state.modal.relation
    dispatch({ type: 'set_pending', pending: true })
    try {
      const res = await deletePersonRelationAction(
        personId,
        target.relationId,
        target.other.personId,
      )
      if (!res.ok) {
        toast.error(res.error.message)
        dispatch({ type: 'set_pending', pending: false })
        return
      }
      toast.success(copy.toastDeleted)
      dispatch({ type: 'remove_relation', relationId: target.relationId })
      router.refresh()
    } catch {
      toast.error(copy.deleteFailed)
      dispatch({ type: 'set_pending', pending: false })
    }
  }

  const groupedItems = useMemo(() => {
    return PERSON_RELATION_GROUPS.map((group) => ({
      group,
      items: state.items.filter((item) => getRelationDefinition(item.kind).group === group.key),
    })).filter((entry) => entry.items.length > 0)
  }, [state.items])

  return (
    <aside className="flex flex-col gap-4 rounded-card border border-line-soft bg-surface p-5">
      <div className="flex flex-col gap-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="m-0 text-base font-semibold whitespace-nowrap text-ink">
            {copy.title(personName)}
            {state.items.length > 0 ? (
              <span className="ml-1.5 font-normal text-muted">· {state.items.length}</span>
            ) : null}
          </h2>

          {state.items.length > 0 ? (
            <div
              role="group"
              aria-label={copy.viewModeLabel}
              className="inline-flex items-center rounded-full border border-line-soft bg-canvas p-0.5"
            >
              <Chip
                variant="subtle"
                size="sm"
                selected={state.viewMode === 'list'}
                aria-pressed={state.viewMode === 'list'}
                onClick={() => changeViewMode('list')}
              >
                {copy.viewList}
              </Chip>
              <Chip
                variant="subtle"
                size="sm"
                selected={state.viewMode === 'graph'}
                aria-pressed={state.viewMode === 'graph'}
                onClick={() => changeViewMode('graph')}
              >
                {copy.viewGraph}
              </Chip>
            </div>
          ) : null}
        </div>

        <p className="m-0 inline-flex items-center gap-1.5 text-xs text-muted">
          <LockIcon size={12} className="flex-none" />
          <span>{copy.privacyNote}</span>
        </p>
      </div>

      {state.error !== null && state.items.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-line bg-canvas/45 px-4 py-6 text-center">
          <div className="flex flex-col gap-1">
            <p className="m-0 text-sm font-semibold text-ink">{copy.loadErrorTitle}</p>
            <p className="m-0 text-xs text-muted">{copy.loadErrorText}</p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            loading={state.pending}
            onClick={() => void handleRetry()}
          >
            {copy.retry}
          </Button>
        </div>
      ) : state.items.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-line bg-canvas/45 px-4 py-6 text-center">
          <div className="flex size-10 items-center justify-center rounded-2xl bg-primary-soft text-primary">
            <NetworkIcon size={18} />
          </div>
          <div className="flex flex-col gap-1">
            <p className="m-0 text-sm font-semibold text-ink">{copy.emptyTitle(personName)}</p>
            <p className="m-0 text-xs leading-relaxed text-muted">{copy.emptyText}</p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => dispatch({ type: 'open_add' })}
            className="w-full"
          >
            <PlusIcon size={15} />
            {copy.addButton}
          </Button>
        </div>
      ) : (
        <>
          {state.viewMode === 'graph' ? (
            <PersonRelationsGraph
              personId={personId}
              personName={personName}
              personAvatarUrl={personAvatarUrl}
              items={state.items}
              onShowList={() => changeViewMode('list')}
            />
          ) : (
            <div className="flex flex-col gap-4">
              {groupedItems.map(({ group, items }) => (
                <div key={group.key} className="flex flex-col gap-2">
                  <h3 className="m-0 text-xs font-semibold tracking-wide text-muted uppercase">
                    {group.label}
                  </h3>
                  <ul className="m-0 flex list-none flex-col gap-2 p-0">
                    {items.map((item) => {
                      const label = getRelationLabel(item.kind, item.form)
                      const inverseLabel = getInverseRelationLabel(item.kind, item.inverseForm)
                      const style = RELATION_GROUP_STYLES[group.key]
                      return (
                        <li
                          key={item.relationId}
                          className="flex items-center justify-between gap-2 rounded-2xl border border-line-soft bg-canvas/45 px-3 py-2.5"
                        >
                          <NextLink
                            href={routes.personDetail(item.other.personId)}
                            className="flex min-w-0 flex-1 items-center gap-2.5 no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                          >
                            <span className={`inline-flex rounded-full ring-2 ${style.ringClass}`}>
                              <Avatar
                                src={item.other.avatarUrl}
                                alt={item.other.nickname}
                                initials={initialsOf(item.other.nickname)}
                                size="sm"
                                tone={avatarToneFor(item.other.personId)}
                              />
                            </span>
                            <div className="min-w-0">
                              <p className="m-0 truncate text-sm font-semibold text-ink">
                                {item.other.nickname}
                                {item.other.hasAccount ? (
                                  <span className="ml-1 text-[11px] font-normal text-muted">
                                    {copy.hasAccountDot}
                                  </span>
                                ) : null}
                              </p>
                              <p className="m-0 truncate text-xs text-muted">
                                {copy.inverseLine(personName, inverseLabel)}
                              </p>
                            </div>
                          </NextLink>

                          <div className="flex flex-none items-center gap-1">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${style.pillClass}`}
                            >
                              {label}
                            </span>
                            <DropdownMenu
                              triggerLabel={copy.menuTriggerLabel(item.other.nickname)}
                              items={[
                                {
                                  id: 'edit',
                                  label: copy.editAction,
                                  onSelect: () => dispatch({ type: 'open_edit', relation: item }),
                                },
                                {
                                  id: 'delete',
                                  label: copy.removeAction,
                                  danger: true,
                                  onSelect: () => dispatch({ type: 'open_delete', relation: item }),
                                },
                              ]}
                            />
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              ))}
            </div>
          )}

          <Button
            variant="secondary"
            size="sm"
            onClick={() => dispatch({ type: 'open_add' })}
            className="w-full"
          >
            <PlusIcon size={15} />
            {copy.addButton}
          </Button>
        </>
      )}

      {state.modal?.type === 'add' || state.modal?.type === 'edit' ? (
        <PersonRelationModal
          key={
            state.modal.type === 'edit'
              ? `edit-${state.modal.relation.relationId}`
              : `add-${personId}`
          }
          open
          mode={state.modal.type}
          personId={personId}
          personName={personName}
          personAvatarUrl={personAvatarUrl}
          existingRelations={state.items}
          editingRelation={state.modal.type === 'edit' ? state.modal.relation : undefined}
          allPersons={allPersons}
          tags={tags}
          onClose={() => dispatch({ type: 'close_modal' })}
          onSaved={(relation) => {
            dispatch({ type: 'upsert_relation', relation })
            router.refresh()
          }}
          onSwitchToEdit={(relation) => dispatch({ type: 'open_edit', relation })}
          onPersonCreated={() => router.refresh()}
        />
      ) : null}

      {state.modal?.type === 'delete' ? (
        <ConfirmDialog
          open
          title={copy.confirmDeleteTitle(personName, state.modal.relation.other.nickname)}
          description={copy.confirmDeleteText}
          confirmLabel={copy.confirmDeleteAction}
          cancelLabel={copy.modalCancel}
          closeLabel={copy.modalClose}
          pending={state.pending}
          onConfirm={() => void handleConfirmDelete()}
          onClose={() => dispatch({ type: 'close_modal' })}
        />
      ) : null}
    </aside>
  )
}
