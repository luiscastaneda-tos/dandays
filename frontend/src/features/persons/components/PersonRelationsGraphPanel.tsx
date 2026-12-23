'use client'

import { Button } from '@/components/atoms/Button'
import { LockIcon, NetworkIcon, PlusIcon } from '@/components/atoms/icons'
import { PersonRelationsGraph } from '@/features/persons/components/PersonRelationsGraph'
import { personsCopy } from '@/features/persons/copy'
import type { PersonRelationItem } from '@/features/persons/types'

const WIDE_GRAPH_MAX_VISIBLE = 12

type PersonRelationsGraphPanelProps = {
  personId: string
  personName: string
  personAvatarUrl: string | null
  items: PersonRelationItem[]
  error: string | null
  pending: boolean
  onRetry: () => void
  onOpenAdd: () => void
  onExpandList: () => void
}

export function PersonRelationsGraphPanel({
  personId,
  personName,
  personAvatarUrl,
  items,
  error,
  pending,
  onRetry,
  onOpenAdd,
  onExpandList,
}: PersonRelationsGraphPanelProps) {
  const { relations: copy } = personsCopy

  return (
    <section className="flex flex-col gap-4 rounded-card border border-line-soft bg-surface p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="m-0 font-serif text-2xl font-medium text-ink">
            {copy.networkTabTitle(personName)}
            {items.length > 0 ? (
              <span className="ml-2 font-sans text-sm font-normal text-muted">
                · {items.length}
              </span>
            ) : null}
          </h2>
          <p className="m-0 inline-flex items-center gap-1.5 text-xs text-muted">
            <LockIcon size={12} className="flex-none" />
            <span>{copy.privacyNote}</span>
          </p>
        </div>

        {items.length > 0 ? (
          <Button variant="secondary" size="sm" onClick={onOpenAdd}>
            <PlusIcon size={15} />
            {copy.addButton}
          </Button>
        ) : null}
      </div>

      {error !== null && items.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-line bg-canvas/45 px-6 py-12 text-center">
          <div className="flex flex-col gap-1">
            <p className="m-0 text-sm font-semibold text-ink">{copy.loadErrorTitle}</p>
            <p className="m-0 text-xs text-muted">{copy.loadErrorText}</p>
          </div>
          <Button variant="secondary" size="sm" loading={pending} onClick={onRetry}>
            {copy.retry}
          </Button>
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center gap-3.5 rounded-2xl border border-dashed border-line bg-canvas/45 px-6 py-14 text-center">
          <div className="flex size-12 items-center justify-center rounded-2xl bg-primary-soft text-primary">
            <NetworkIcon size={22} />
          </div>
          <div className="flex max-w-sm flex-col gap-1">
            <p className="m-0 text-base font-semibold text-ink">{copy.emptyTitle(personName)}</p>
            <p className="m-0 text-sm leading-relaxed text-muted">{copy.emptyText}</p>
          </div>
          <Button variant="secondary" size="sm" onClick={onOpenAdd}>
            <PlusIcon size={15} />
            {copy.addButton}
          </Button>
        </div>
      ) : (
        <PersonRelationsGraph
          personId={personId}
          personName={personName}
          personAvatarUrl={personAvatarUrl}
          items={items}
          maxVisible={WIDE_GRAPH_MAX_VISIBLE}
          variant="wide"
          onShowList={onExpandList}
        />
      )}
    </section>
  )
}
