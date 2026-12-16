'use client'

import { Avatar } from '@/components/atoms/Avatar'
import { avatarToneFor } from '@/components/atoms/avatar-tone'
import { ButtonLink } from '@/components/atoms/Link'
import { UnstyledButton } from '@/components/atoms/UnstyledButton'
import { personsCopy } from '@/features/persons/copy'
import type { PersonsGraphNode } from '@/features/persons/types'
import { initialsOf } from '@/lib/initials'
import { routes } from '@/lib/routes'

const copy = personsCopy.network

type PersonsNetworkDetailPanelProps = {
  selectedNode: PersonsGraphNode | null
  connectedNodes: readonly PersonsGraphNode[]
  onSelectPerson: (personId: string) => void
}

function formatSubtitle(node: PersonsGraphNode): string | null {
  const parts: string[] = []
  if (node.relationship !== null && node.relationship.trim() !== '') {
    parts.push(node.relationship)
  }
  if (node.username !== null) {
    parts.push(`@${node.username}`)
  }
  return parts.length === 0 ? null : parts.join(' · ')
}

export function PersonsNetworkDetailPanel({
  selectedNode,
  connectedNodes,
  onSelectPerson,
}: PersonsNetworkDetailPanelProps) {
  const subtitle = selectedNode === null ? null : formatSubtitle(selectedNode)

  return (
    <aside className="flex flex-col gap-3">
      {selectedNode === null ? (
        <div className="flex flex-col gap-2 rounded-card border border-line-soft bg-surface p-5">
          <h2 className="m-0 text-[15px] font-semibold text-ink">{copy.panelEmptyTitle}</h2>
          <p className="m-0 text-[13px] leading-relaxed text-muted">{copy.panelEmptyText}</p>
        </div>
      ) : (
        <div className="flex flex-col gap-4 rounded-card border border-line-soft bg-surface p-5">
          <div className="flex items-center gap-3">
            <Avatar
              src={selectedNode.avatarUrl}
              alt={selectedNode.displayName}
              initials={initialsOf(selectedNode.displayName)}
              size="md"
              tone={avatarToneFor(selectedNode.personId)}
            />
            <div className="min-w-0">
              <h2 className="m-0 truncate text-[16px] font-semibold text-ink">
                {selectedNode.displayName}
              </h2>
              {subtitle === null ? null : (
                <p className="m-0 truncate text-xs text-muted">{subtitle}</p>
              )}
            </div>
          </div>

          {!selectedNode.linked ? (
            <p className="m-0 text-[13px] leading-relaxed text-muted">{copy.unlinkedPanelHint}</p>
          ) : (
            <div className="flex flex-col gap-2.5">
              <p className="m-0 text-xs font-medium text-muted">
                {copy.connectedCount(connectedNodes.length)}
              </p>
              {connectedNodes.length === 0 ? null : (
                <ul className="m-0 flex max-h-56 list-none flex-col gap-1 overflow-y-auto p-0">
                  {connectedNodes.map((peer) => (
                    <li key={peer.personId}>
                      <UnstyledButton
                        onClick={() => onSelectPerson(peer.personId)}
                        className="flex w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-left transition-colors hover:bg-surface-hover"
                      >
                        <Avatar
                          src={peer.avatarUrl}
                          alt={peer.displayName}
                          initials={initialsOf(peer.displayName)}
                          size="xs"
                          tone={avatarToneFor(peer.personId)}
                        />
                        <span className="truncate text-sm font-medium text-ink">
                          {peer.displayName}
                        </span>
                      </UnstyledButton>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <ButtonLink
            href={routes.personDetail(selectedNode.personId)}
            variant="secondary"
            size="sm"
            className="w-full justify-center"
          >
            {copy.viewProfileOf(selectedNode.displayName)}
          </ButtonLink>
        </div>
      )}

      <p className="m-0 px-1 text-xs leading-relaxed text-muted">{copy.privacyFootnote}</p>
    </aside>
  )
}
