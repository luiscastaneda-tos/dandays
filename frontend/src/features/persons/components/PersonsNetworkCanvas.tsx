'use client'

import { useMemo } from 'react'
import { Avatar } from '@/components/atoms/Avatar'
import { avatarToneFor } from '@/components/atoms/avatar-tone'
import { CheckIcon } from '@/components/atoms/icons'
import { UnstyledButton } from '@/components/atoms/UnstyledButton'
import { personsCopy } from '@/features/persons/copy'
import {
  buildMutualEdgePath,
  GRAPH_CENTER,
  GRAPH_HEIGHT,
  GRAPH_WIDTH,
  layoutNetworkNodes,
} from '@/features/persons/network-layout'
import type { PersonsGraphData } from '@/features/persons/types'
import { initialsOf } from '@/lib/initials'

const copy = personsCopy.network

type PersonsNetworkCanvasProps = {
  graph: PersonsGraphData
  selectedPersonId: string | null
  connectedIds: ReadonlySet<string>
  onSelectPerson: (personId: string | null) => void
}

export function PersonsNetworkCanvas({
  graph,
  selectedPersonId,
  connectedIds,
  onSelectPerson,
}: PersonsNetworkCanvasProps) {
  const positioned = useMemo(() => layoutNetworkNodes(graph.nodes), [graph.nodes])
  const byId = useMemo(
    () => new Map(positioned.map((item) => [item.node.personId, item])),
    [positioned],
  )
  const compact = positioned.length > 24

  return (
    <div className="flex flex-col overflow-hidden rounded-card border border-line-soft bg-surface">
      <div
        role="region"
        aria-label={copy.canvasAriaLabel}
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            onSelectPerson(null)
          }
        }}
        className="relative aspect-[760/560] w-full overflow-hidden select-none"
      >
        <svg
          viewBox={`0 0 ${String(GRAPH_WIDTH)} ${String(GRAPH_HEIGHT)}`}
          aria-hidden="true"
          onClick={() => onSelectPerson(null)}
          className="h-full w-full"
        >
          {positioned.map((item) => {
            const isSelected = selectedPersonId === item.node.personId
            const isDimmed =
              selectedPersonId !== null && !isSelected && !connectedIds.has(item.node.personId)
            return (
              <line
                key={`spoke-${item.node.personId}`}
                x1={GRAPH_CENTER.x}
                y1={GRAPH_CENTER.y}
                x2={item.x}
                y2={item.y}
                stroke={isSelected ? 'var(--color-primary)' : 'var(--color-line)'}
                strokeWidth={isSelected ? 2.25 : 1.25}
                strokeDasharray={item.node.linked ? undefined : '4 5'}
                opacity={isDimmed ? 0.3 : 1}
              />
            )
          })}

          {graph.edges.map((edge) => {
            const from = byId.get(edge.fromPersonId)
            const to = byId.get(edge.toPersonId)
            if (from === undefined || to === undefined) {
              return null
            }
            const touchesSelected =
              selectedPersonId !== null &&
              (edge.fromPersonId === selectedPersonId || edge.toPersonId === selectedPersonId)
            const isDimmed = selectedPersonId !== null && !touchesSelected
            return (
              <path
                key={`edge-${edge.fromPersonId}-${edge.toPersonId}`}
                d={buildMutualEdgePath(from, to)}
                fill="none"
                stroke="var(--color-primary)"
                strokeWidth={touchesSelected ? 2.5 : 1.6}
                strokeLinecap="round"
                opacity={touchesSelected ? 0.95 : isDimmed ? 0.16 : 0.52}
              />
            )
          })}
        </svg>

        <div
          style={{
            left: `${String((GRAPH_CENTER.x / GRAPH_WIDTH) * 100)}%`,
            top: `${String((GRAPH_CENTER.y / GRAPH_HEIGHT) * 100)}%`,
          }}
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
        >
          <UnstyledButton
            onClick={() => onSelectPerson(null)}
            aria-label={copy.youLabel}
            className="pointer-events-auto flex flex-col items-center gap-1 rounded-2xl p-1"
          >
            <span className="inline-flex size-16 items-center justify-center overflow-hidden rounded-full bg-primary font-serif text-lg font-medium text-on-primary shadow-sm ring-4 ring-surface">
              {graph.me.avatarUrl === null ? (
                initialsOf(graph.me.displayName)
              ) : (
                <Avatar
                  src={graph.me.avatarUrl}
                  alt={graph.me.displayName}
                  initials={initialsOf(graph.me.displayName)}
                  size="lg"
                />
              )}
            </span>
            <span className="rounded-full bg-surface/90 px-2 py-0.5 text-xs font-semibold text-ink">
              {copy.youLabel}
            </span>
          </UnstyledButton>
        </div>

        {positioned.map((item) => {
          const { node } = item
          const isSelected = selectedPersonId === node.personId
          const isConnected = connectedIds.has(node.personId)
          const isDimmed = selectedPersonId !== null && !isSelected && !isConnected
          return (
            <div
              key={node.personId}
              style={{
                left: `${String((item.x / GRAPH_WIDTH) * 100)}%`,
                top: `${String((item.y / GRAPH_HEIGHT) * 100)}%`,
              }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 transition-opacity ${
                isDimmed ? 'opacity-45' : 'opacity-100'
              }`}
            >
              <UnstyledButton
                aria-label={copy.nodeAriaLabel(node.displayName, node.relationship, node.linked)}
                aria-pressed={isSelected}
                onClick={(event) => {
                  event.stopPropagation()
                  onSelectPerson(isSelected ? null : node.personId)
                }}
                className="group flex flex-col items-center gap-1 rounded-2xl p-1 text-center"
              >
                <span
                  className={`relative inline-flex rounded-full transition-transform group-hover:scale-105 ${
                    isSelected
                      ? 'ring-2 ring-primary ring-offset-2 ring-offset-surface'
                      : node.linked
                        ? 'ring-2 ring-surface'
                        : 'ring-1 ring-line ring-offset-1 ring-offset-surface'
                  }`}
                >
                  <Avatar
                    src={node.avatarUrl}
                    alt={node.displayName}
                    initials={initialsOf(node.displayName)}
                    size={compact ? 'sm' : 'md'}
                    tone={avatarToneFor(node.personId)}
                  />
                  {node.linked ? (
                    <span
                      aria-hidden="true"
                      className="absolute -right-0.5 -bottom-0.5 inline-flex size-4 items-center justify-center rounded-full bg-success text-on-primary ring-2 ring-surface"
                    >
                      <CheckIcon size={10} />
                    </span>
                  ) : null}
                </span>
                {compact && !isSelected && !isConnected ? null : (
                  <span className="flex max-w-[96px] flex-col items-center rounded-lg bg-surface/90 px-1.5 py-0.5 leading-tight">
                    <span className="w-full truncate text-xs font-semibold text-ink">
                      {node.displayName}
                    </span>
                    {node.relationship === null ? null : (
                      <span className="w-full truncate text-[11px] text-muted">
                        {node.relationship}
                      </span>
                    )}
                  </span>
                )}
              </UnstyledButton>
            </div>
          )
        })}
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line-soft px-5 py-3 text-xs text-muted">
        <span className="inline-flex items-center gap-2">
          <span aria-hidden="true" className="h-[1.5px] w-5 bg-line" />
          {copy.legendLinked}
        </span>
        <span className="inline-flex items-center gap-2">
          <span aria-hidden="true" className="w-5 border-t border-dashed border-line" />
          {copy.legendUnlinked}
        </span>
        <span className="inline-flex items-center gap-2">
          <span aria-hidden="true" className="h-[2px] w-5 bg-primary" />
          {copy.legendConnected}
        </span>
      </div>
    </div>
  )
}
