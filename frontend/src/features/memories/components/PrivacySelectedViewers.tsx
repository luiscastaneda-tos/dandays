'use client'

import { IconButton } from '@/components/atoms/IconButton'
import { CloseIcon } from '@/components/atoms/icons'
import { TargetIdentity } from '@/features/memories/components/PrivacyTargetIdentity'
import { PrivacyTargetPicker } from '@/features/memories/components/PrivacyTargetPicker'
import { memoriesCopy } from '@/features/memories/copy'
import { targetDisplayLabel, targetKey } from '@/features/memories/privacy-targets'
import type { GrantTargetItem, MemoryUploadMode, ShareCandidate } from '@/features/memories/types'

type PrivacySelectedViewersProps = {
  open: boolean
  uploadMode: MemoryUploadMode
  uploadGrants: GrantTargetItem[]
  unpinnedViewGrants: GrantTargetItem[]
  excludedKeys: ReadonlySet<string>
  onAddViewGrant: (candidate: ShareCandidate) => void
  onRemoveViewGrant: (targetType: 'person' | 'tag', targetId: string) => void
}

export function PrivacySelectedViewers({
  open,
  uploadMode,
  uploadGrants,
  unpinnedViewGrants,
  excludedKeys,
  onAddViewGrant,
  onRemoveViewGrant,
}: PrivacySelectedViewersProps) {
  const { privacyModal, share } = memoriesCopy

  return (
    <>
      <PrivacyTargetPicker
        open={open}
        ariaLabel={share.searchPlaceholder}
        excludedKeys={excludedKeys}
        onSelect={onAddViewGrant}
      />

      {uploadMode === 'selected' && uploadGrants.length > 0 ? (
        <div className="flex flex-col gap-1.5">
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
            {uploadGrants.map((target) => (
              <li
                key={`pinned-${targetKey(target)}`}
                className="flex items-center justify-between gap-2 rounded-xl border border-line-soft bg-surface px-3 py-2"
              >
                <TargetIdentity target={target} />
                <span className="inline-flex flex-none items-center rounded-full bg-success-soft px-2.5 py-0.5 text-[11px] font-semibold text-success">
                  {privacyModal.pinnedUploadBadge}
                </span>
              </li>
            ))}
          </ul>
          <p className="m-0 text-[11px] text-muted">{privacyModal.pinnedUploadNote}</p>
        </div>
      ) : null}

      {unpinnedViewGrants.length > 0 ? (
        <ul className="m-0 flex max-h-44 list-none flex-col gap-1.5 overflow-y-auto p-0">
          {unpinnedViewGrants.map((target) => {
            const label = targetDisplayLabel(target)
            return (
              <li
                key={targetKey(target)}
                className="flex items-center justify-between gap-2 rounded-xl border border-line-soft bg-surface px-3 py-2"
              >
                <TargetIdentity target={target} />
                <IconButton
                  size="sm"
                  aria-label={share.removeAccess(label)}
                  onClick={() => onRemoveViewGrant(target.type, target.id)}
                >
                  <CloseIcon size={14} />
                </IconButton>
              </li>
            )
          })}
        </ul>
      ) : uploadMode !== 'selected' || uploadGrants.length === 0 ? (
        <p className="m-0 rounded-xl border border-dashed border-line-soft px-3 py-3 text-center text-xs text-muted">
          {privacyModal.selectedViewEmpty}
        </p>
      ) : null}
    </>
  )
}
