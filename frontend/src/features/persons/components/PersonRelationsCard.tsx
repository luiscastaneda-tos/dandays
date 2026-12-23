'use client'

import NextLink from 'next/link'
import { Avatar } from '@/components/atoms/Avatar'
import { avatarToneFor } from '@/components/atoms/avatar-tone'
import { Button } from '@/components/atoms/Button'
import { Chip } from '@/components/atoms/Chip'
import { LockIcon, NetworkIcon, PlusIcon } from '@/components/atoms/icons'
import { DropdownMenu } from '@/components/molecules/DropdownMenu'
import { initialsOf } from '@/lib/initials'
import { getInverseRelationLabel, getRelationLabel } from '@/lib/person-relations'
import { routes } from '@/lib/routes'
import { PersonRelationsGraph } from '@/features/persons/components/PersonRelationsGraph'
import { personsCopy } from '@/features/persons/copy'
import type { UsePersonRelationsReturn } from '@/features/persons/hooks/usePersonRelations'
import { RELATION_GROUP_STYLES } from '@/features/persons/relation-styles'

type PersonRelationsCardProps = {
  personId: string
  personName: string
  personAvatarUrl: string | null
  relations: UsePersonRelationsReturn
}

export function PersonRelationsCard({
  personId,
  personName,
  personAvatarUrl,
  relations,
}: PersonRelationsCardProps) {
  const { relations: copy } = personsCopy
  const {
    items,
    viewMode,
    listExpanded,
    pending,
    error,
    visibleGroupedItems,
    hasMoreInList,
    remainingInList,
    changeViewMode,
    toggleListExpanded,
    openAdd,
    openEdit,
    openDelete,
    handleRetry,
  } = relations

  return (
    <aside className="flex flex-col gap-4 rounded-card border border-line-soft bg-surface p-5">
      <div className="flex flex-col gap-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="m-0 text-base font-semibold whitespace-nowrap text-ink">
            {copy.title(personName)}
            {items.length > 0 ? (
              <span className="ml-1.5 font-normal text-muted">· {items.length}</span>
            ) : null}
          </h2>

          {items.length > 0 ? (
            <div
              role="group"
              aria-label={copy.viewModeLabel}
              className="inline-flex items-center rounded-full border border-line-soft bg-canvas p-0.5 lg:hidden"
            >
              <Chip
                variant="subtle"
                size="sm"
                selected={viewMode === 'list'}
                aria-pressed={viewMode === 'list'}
                onClick={() => changeViewMode('list')}
              >
                {copy.viewList}
              </Chip>
              <Chip
                variant="subtle"
                size="sm"
                selected={viewMode === 'graph'}
                aria-pressed={viewMode === 'graph'}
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

      {error !== null && items.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-line bg-canvas/45 px-4 py-6 text-center">
          <div className="flex flex-col gap-1">
            <p className="m-0 text-sm font-semibold text-ink">{copy.loadErrorTitle}</p>
            <p className="m-0 text-xs text-muted">{copy.loadErrorText}</p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            loading={pending}
            onClick={() => void handleRetry()}
          >
            {copy.retry}
          </Button>
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-line bg-canvas/45 px-4 py-6 text-center">
          <div className="flex size-10 items-center justify-center rounded-2xl bg-primary-soft text-primary">
            <NetworkIcon size={18} />
          </div>
          <div className="flex flex-col gap-1">
            <p className="m-0 text-sm font-semibold text-ink">{copy.emptyTitle(personName)}</p>
            <p className="m-0 text-xs leading-relaxed text-muted">{copy.emptyText}</p>
          </div>
          <Button variant="secondary" size="sm" onClick={openAdd} className="w-full">
            <PlusIcon size={15} />
            {copy.addButton}
          </Button>
        </div>
      ) : (
        <>
          {viewMode === 'graph' ? (
            <div className="lg:hidden">
              <PersonRelationsGraph
                personId={personId}
                personName={personName}
                personAvatarUrl={personAvatarUrl}
                items={items}
                onShowList={() => changeViewMode('list')}
              />
            </div>
          ) : null}

          <div
            className={
              viewMode === 'graph' ? 'hidden lg:flex lg:flex-col lg:gap-4' : 'flex flex-col gap-4'
            }
          >
            {visibleGroupedItems.map(({ group, items: groupItems }) => (
              <div key={group.key} className="flex flex-col gap-2">
                <h3 className="m-0 text-xs font-semibold tracking-wide text-muted uppercase">
                  {group.label}
                </h3>
                <ul className="m-0 flex list-none flex-col gap-2 p-0">
                  {groupItems.map((item) => {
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
                                onSelect: () => openEdit(item),
                              },
                              {
                                id: 'delete',
                                label: copy.removeAction,
                                danger: true,
                                onSelect: () => openDelete(item),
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

            {hasMoreInList ? (
              <Button variant="ghost" size="sm" onClick={toggleListExpanded} className="w-full">
                {listExpanded ? copy.showLessList : copy.showMoreList(remainingInList)}
              </Button>
            ) : null}
          </div>

          <Button variant="secondary" size="sm" onClick={openAdd} className="w-full">
            <PlusIcon size={15} />
            {copy.addButton}
          </Button>
        </>
      )}
    </aside>
  )
}
