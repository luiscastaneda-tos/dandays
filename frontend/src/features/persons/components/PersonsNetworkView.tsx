'use client'

import NextLink from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'
import { Button } from '@/components/atoms/Button'
import { Chip } from '@/components/atoms/Chip'
import { NetworkIcon, PlusIcon } from '@/components/atoms/icons'
import { ButtonLink } from '@/components/atoms/Link'
import { InlineAlert } from '@/components/molecules/InlineAlert'
import { PersonFormModal } from '@/features/persons/components/PersonFormModal'
import {
  PersonsEmptyState,
  PersonsErrorState,
} from '@/features/persons/components/PersonsGridStates'
import { PersonsNetworkCanvas } from '@/features/persons/components/PersonsNetworkCanvas'
import { PersonsNetworkDetailPanel } from '@/features/persons/components/PersonsNetworkDetailPanel'
import { personsCopy } from '@/features/persons/copy'
import type { PersonsGraphData, PersonsGraphNode, TagItem } from '@/features/persons/types'
import { routes } from '@/lib/routes'

type PersonsNetworkViewProps = {
  initialStatus: 'ok' | 'error'
  initialGraph: PersonsGraphData | null
  initialTags: TagItem[]
  activeTagId: string
  initialSelectedPersonId: string | null
}

export function PersonsNetworkView({
  initialStatus,
  initialGraph,
  initialTags,
  activeTagId,
  initialSelectedPersonId,
}: PersonsNetworkViewProps) {
  const router = useRouter()
  const { header, filters, network } = personsCopy

  const validInitialSelected =
    initialSelectedPersonId !== null &&
    initialGraph?.nodes.some((node) => node.personId === initialSelectedPersonId) === true
      ? initialSelectedPersonId
      : null

  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(validInitialSelected)
  const [addModalOpen, setAddModalOpen] = useState(false)

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && selectedPersonId !== null && !addModalOpen) {
        setSelectedPersonId(null)
        window.history.replaceState(null, '', routes.personsNetwork(activeTagId || undefined))
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [activeTagId, addModalOpen, selectedPersonId])

  const effectiveSelectedId =
    selectedPersonId !== null &&
    initialGraph?.nodes.some((node) => node.personId === selectedPersonId) === true
      ? selectedPersonId
      : null

  const { selectedNode, connectedIds, connectedNodes } = useMemo(() => {
    if (initialGraph === null || effectiveSelectedId === null) {
      return {
        selectedNode: null as PersonsGraphNode | null,
        connectedIds: new Set<string>(),
        connectedNodes: [] as PersonsGraphNode[],
      }
    }
    const nodeById = new Map(initialGraph.nodes.map((node) => [node.personId, node]))
    const current = nodeById.get(effectiveSelectedId) ?? null
    const peers = new Set<string>()
    for (const edge of initialGraph.edges) {
      if (edge.fromPersonId === effectiveSelectedId) {
        peers.add(edge.toPersonId)
      } else if (edge.toPersonId === effectiveSelectedId) {
        peers.add(edge.fromPersonId)
      }
    }
    const peerNodes: PersonsGraphNode[] = []
    for (const peerId of peers) {
      const peer = nodeById.get(peerId)
      if (peer !== undefined) {
        peerNodes.push(peer)
      }
    }
    return { selectedNode: current, connectedIds: peers, connectedNodes: peerNodes }
  }, [effectiveSelectedId, initialGraph])

  function handleSelectPerson(nextPersonId: string | null) {
    setSelectedPersonId(nextPersonId)
    const nextHref = routes.personsNetwork(activeTagId || undefined, nextPersonId ?? undefined)
    window.history.replaceState(null, '', nextHref)
  }

  function handleSelectTag(nextTagId: string) {
    setSelectedPersonId(null)
    router.push(routes.personsNetwork(nextTagId || undefined))
  }

  const activeTagName =
    activeTagId === '' ? null : (initialTags.find((tag) => tag.id === activeTagId)?.name ?? null)

  return (
    <div className="flex flex-1 flex-col gap-5">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="m-0 font-serif text-[32px] leading-[1.08] font-medium tracking-[-0.02em] text-ink md:text-[38px]">
            {header.title}
          </h1>
          <p className="m-0 text-sm text-muted md:text-[15px]">{network.subtitle}</p>
        </div>

        <div className="hidden items-center gap-3 md:flex">
          <div className="inline-flex items-center rounded-full border border-line-soft bg-surface p-1">
            <NextLink
              href={routes.personsWithTag(activeTagId)}
              className="rounded-full px-3.5 py-1.5 text-xs font-medium text-muted no-underline transition-colors hover:text-ink"
            >
              {header.gridView}
            </NextLink>
            <span className="rounded-full bg-primary px-3.5 py-1.5 text-xs font-semibold text-on-primary">
              {header.networkView}
            </span>
          </div>
          <Button size="sm" onClick={() => setAddModalOpen(true)}>
            <PlusIcon size={16} />
            {header.addPerson}
          </Button>
        </div>
      </div>

      <div className="flex flex-col items-center gap-3 rounded-card border border-line-soft bg-surface px-6 py-10 text-center md:hidden">
        <span
          aria-hidden="true"
          className="inline-flex size-12 items-center justify-center rounded-full bg-primary-soft text-primary"
        >
          <NetworkIcon size={22} />
        </span>
        <h2 className="m-0 font-serif text-[22px] leading-snug font-medium text-ink">
          {network.mobileOnlyTitle}
        </h2>
        <p className="m-0 max-w-[300px] text-sm leading-relaxed text-muted">
          {network.mobileOnlyText}
        </p>
        <ButtonLink
          href={routes.personsWithTag(activeTagId)}
          variant="primary"
          size="sm"
          className="mt-1"
        >
          {network.mobileOnlyAction}
        </ButtonLink>
      </div>

      <div className="hidden flex-1 flex-col gap-5 md:flex">
        {initialTags.length === 0 ? null : (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-muted">{filters.tagsLabel}</span>
            <Chip selected={activeTagId === ''} onClick={() => handleSelectTag('')}>
              {filters.allTags}
            </Chip>
            {initialTags.map((tag) => (
              <Chip
                key={tag.id}
                selected={activeTagId === tag.id}
                onClick={() => handleSelectTag(tag.id)}
              >
                <span>{tag.name}</span>
                <span className="opacity-70">{tag.personCount}</span>
              </Chip>
            ))}
          </div>
        )}

        {initialStatus === 'error' || initialGraph === null ? (
          <PersonsErrorState onRetry={() => router.refresh()} />
        ) : initialGraph.nodes.length === 0 ? (
          activeTagName !== null ? (
            <div className="flex flex-col items-center gap-3 rounded-card border border-line-soft bg-surface px-6 py-14 text-center">
              <h2 className="m-0 font-serif text-[24px] font-medium text-ink">
                {network.emptyTagTitle(activeTagName)}
              </h2>
              <p className="m-0 text-sm text-muted">{network.emptyTagText}</p>
              <Button variant="secondary" size="sm" onClick={() => handleSelectTag('')}>
                {network.emptyTagAction}
              </Button>
            </div>
          ) : (
            <PersonsEmptyState onAdd={() => setAddModalOpen(true)} />
          )
        ) : (
          <>
            {initialGraph.truncated ? (
              <InlineAlert tone="brand">{network.truncatedNotice}</InlineAlert>
            ) : null}

            <div className="grid grid-cols-[minmax(0,1fr)_290px] items-start gap-5">
              <PersonsNetworkCanvas
                graph={initialGraph}
                selectedPersonId={effectiveSelectedId}
                connectedIds={connectedIds}
                onSelectPerson={handleSelectPerson}
              />
              <PersonsNetworkDetailPanel
                selectedNode={selectedNode}
                connectedNodes={connectedNodes}
                onSelectPerson={(personId) => handleSelectPerson(personId)}
              />
            </div>

            <p role="status" className="sr-only">
              {selectedNode === null
                ? ''
                : network.announcementSelected(selectedNode.displayName, connectedNodes.length)}
            </p>
          </>
        )}
      </div>

      {addModalOpen ? (
        <PersonFormModal
          key="create-person-network"
          open
          mode="create"
          tags={initialTags}
          onClose={() => setAddModalOpen(false)}
          onSaved={() => router.refresh()}
          onTagCreated={() => router.refresh()}
        />
      ) : null}
    </div>
  )
}
