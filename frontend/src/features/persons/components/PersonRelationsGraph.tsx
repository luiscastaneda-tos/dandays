'use client'

import NextLink from 'next/link'
import { Avatar } from '@/components/atoms/Avatar'
import { avatarToneFor } from '@/components/atoms/avatar-tone'
import { UnstyledButton } from '@/components/atoms/UnstyledButton'
import { initialsOf } from '@/lib/initials'
import {
  getRelationDefinition,
  getRelationLabel,
  PERSON_RELATION_GROUPS,
} from '@/lib/person-relations'
import { routes } from '@/lib/routes'
import { personsCopy } from '@/features/persons/copy'
import { RELATION_GROUP_STYLES } from '@/features/persons/relation-styles'
import type { PersonRelationItem } from '@/features/persons/types'

const GRAPH_DIMENSIONS = {
  compact: {
    width: 320,
    height: 290,
    centerX: 160,
    centerY: 145,
    radiusX: 96,
    radiusY: 96,
    aspectClass: 'aspect-[320/290]',
    centerAvatarSize: 'md' as const,
    nodeAvatarSize: 'sm' as const,
    centerLabelMaxWidth: 'max-w-[90px]',
    nodeNameMaxWidth: 'max-w-[78px]',
    nodePillMaxWidth: 'max-w-[82px]',
  },
  wide: {
    width: 560,
    height: 380,
    centerX: 280,
    centerY: 190,
    radiusX: 195,
    radiusY: 132,
    aspectClass: 'aspect-[560/380]',
    centerAvatarSize: 'lg' as const,
    nodeAvatarSize: 'md' as const,
    centerLabelMaxWidth: 'max-w-[120px]',
    nodeNameMaxWidth: 'max-w-[104px]',
    nodePillMaxWidth: 'max-w-[108px]',
  },
}

const DEFAULT_MAX_VISIBLE_NODES = 7

type PersonRelationsGraphProps = {
  personId: string
  personName: string
  personAvatarUrl: string | null
  items: PersonRelationItem[]
  onShowList: () => void
  maxVisible?: number
  variant?: 'compact' | 'wide'
}

export function PersonRelationsGraph({
  personId,
  personName,
  personAvatarUrl,
  items,
  onShowList,
  maxVisible = DEFAULT_MAX_VISIBLE_NODES,
  variant = 'compact',
}: PersonRelationsGraphProps) {
  const { relations: copy } = personsCopy
  const dims = GRAPH_DIMENSIONS[variant]
  const hasOverflow = items.length > maxVisible
  const visibleItems = items.slice(0, maxVisible)
  const remainingCount = items.length - visibleItems.length
  const slotCount = hasOverflow ? visibleItems.length + 1 : visibleItems.length

  const positioned = visibleItems.map((item, index) => {
    const angle = -Math.PI / 2 + (2 * Math.PI * index) / Math.max(slotCount, 1)
    const x = dims.centerX + dims.radiusX * Math.cos(angle)
    const y = dims.centerY + dims.radiusY * Math.sin(angle)
    const definition = getRelationDefinition(item.kind)
    const label = getRelationLabel(item.kind, item.form)
    const style = RELATION_GROUP_STYLES[definition.group]
    return { item, x, y, label, style }
  })

  const overflowPosition = hasOverflow
    ? (() => {
        const angle = -Math.PI / 2 + (2 * Math.PI * visibleItems.length) / slotCount
        return {
          x: dims.centerX + dims.radiusX * Math.cos(angle),
          y: dims.centerY + dims.radiusY * Math.sin(angle),
        }
      })()
    : null

  return (
    <div className="flex flex-col gap-3">
      <div
        className={`relative ${dims.aspectClass} w-full overflow-hidden rounded-2xl border border-line-soft bg-canvas/55 select-none`}
      >
        <svg
          viewBox={`0 0 ${String(dims.width)} ${String(dims.height)}`}
          role="img"
          aria-label={copy.graphAriaLabel(personName)}
          className="h-full w-full"
        >
          {positioned.map((node) => (
            <line
              key={`spoke-${node.item.relationId}`}
              x1={dims.centerX}
              y1={dims.centerY}
              x2={node.x}
              y2={node.y}
              stroke={node.style.stroke}
              strokeWidth={1.75}
              strokeOpacity={0.55}
            />
          ))}
          {overflowPosition !== null ? (
            <line
              x1={dims.centerX}
              y1={dims.centerY}
              x2={overflowPosition.x}
              y2={overflowPosition.y}
              stroke="var(--color-line)"
              strokeWidth={1.5}
              strokeDasharray="4 4"
            />
          ) : null}
        </svg>

        <div
          style={{
            left: `${String((dims.centerX / dims.width) * 100)}%`,
            top: `${String((dims.centerY / dims.height) * 100)}%`,
          }}
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
        >
          <div className="flex flex-col items-center gap-1">
            <span className="inline-flex rounded-full bg-surface p-0.5 shadow-sm ring-2 ring-primary">
              <Avatar
                src={personAvatarUrl}
                alt={personName}
                initials={initialsOf(personName)}
                size={dims.centerAvatarSize}
                tone={avatarToneFor(personId)}
              />
            </span>
            <span
              className={`${dims.centerLabelMaxWidth} truncate rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold text-on-primary shadow-sm`}
            >
              {personName}
            </span>
          </div>
        </div>

        {positioned.map((node) => (
          <div
            key={node.item.relationId}
            style={{
              left: `${String((node.x / dims.width) * 100)}%`,
              top: `${String((node.y / dims.height) * 100)}%`,
            }}
            className="absolute -translate-x-1/2 -translate-y-1/2"
          >
            <NextLink
              href={routes.personDetail(node.item.other.personId)}
              aria-label={copy.graphNodeAriaLabel(node.item.other.nickname, node.label, personName)}
              className="group flex flex-col items-center gap-0.5 rounded-xl p-0.5 text-center no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span
                className={`inline-flex rounded-full bg-surface p-0.5 ring-2 transition-transform group-hover:scale-105 ${node.style.ringClass}`}
              >
                <Avatar
                  src={node.item.other.avatarUrl}
                  alt={node.item.other.nickname}
                  initials={initialsOf(node.item.other.nickname)}
                  size={dims.nodeAvatarSize}
                  tone={avatarToneFor(node.item.other.personId)}
                />
              </span>
              <span
                className={`${dims.nodeNameMaxWidth} truncate rounded-md bg-surface/95 px-1.5 py-0.5 text-[11px] leading-tight font-semibold text-ink shadow-xs`}
              >
                {node.item.other.nickname}
              </span>
              <span
                className={`${dims.nodePillMaxWidth} truncate rounded-full px-1.5 py-px text-[10px] leading-tight font-semibold ${node.style.pillClass}`}
              >
                {node.label}
              </span>
            </NextLink>
          </div>
        ))}

        {overflowPosition !== null ? (
          <div
            style={{
              left: `${String((overflowPosition.x / dims.width) * 100)}%`,
              top: `${String((overflowPosition.y / dims.height) * 100)}%`,
            }}
            className="absolute -translate-x-1/2 -translate-y-1/2"
          >
            <UnstyledButton
              onClick={onShowList}
              aria-label={copy.graphMoreAriaLabel(remainingCount)}
              className="flex flex-col items-center gap-1 rounded-xl p-1 text-center transition-transform hover:scale-105"
            >
              <span className="inline-flex size-9 items-center justify-center rounded-full border border-dashed border-line bg-surface text-xs font-semibold text-ink-soft shadow-xs">
                +{remainingCount}
              </span>
            </UnstyledButton>
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-muted">
        {PERSON_RELATION_GROUPS.map((group) => (
          <span key={group.key} className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className={`size-2 rounded-full ${RELATION_GROUP_STYLES[group.key].dotClass}`}
            />
            {group.label}
          </span>
        ))}
      </div>

      <p className="m-0 text-xs text-muted">{copy.graphHint}</p>
    </div>
  )
}
