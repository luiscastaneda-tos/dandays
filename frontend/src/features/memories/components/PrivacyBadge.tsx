'use client'

import { LockIcon, UsersIcon } from '@/components/atoms/icons'
import { AvatarStack } from '@/components/molecules/AvatarStack'
import { memoriesCopy } from '@/features/memories/copy'
import type { FolderAccessSummary, MemoryCardAccessSummary } from '@/features/memories/types'

type PrivacyBadgeProps = {
  access: FolderAccessSummary | MemoryCardAccessSummary | null
  entity: 'folder' | 'memory'
  inheritedFolderName?: string
  showAvatars?: boolean
}

export function PrivacyBadge({
  access,
  entity,
  inheritedFolderName,
  showAvatars = true,
}: PrivacyBadgeProps) {
  if (access === null) {
    return null
  }

  const isNoInherit =
    'inheritsAccess' in access && !access.inheritsAccess && access.mode === 'private'

  let label: string
  let toneClass: string
  let isPrivateIcon = false

  if (isNoInherit) {
    label = memoriesCopy.privacy.noInherit
    toneClass = 'bg-canvas text-ink-soft'
    isPrivateIcon = true
  } else if (access.mode === 'private') {
    label = memoriesCopy.privacy.private
    toneClass = 'bg-canvas text-ink-soft'
    isPrivateIcon = true
  } else if (access.mode === 'inherited') {
    label =
      entity === 'memory' && inheritedFolderName !== undefined
        ? memoriesCopy.privacy.inheritedFrom(inheritedFolderName)
        : entity === 'memory'
          ? memoriesCopy.privacy.inheritedMemory
          : memoriesCopy.privacy.inherited
    toneClass = 'bg-avatar-sky/75 text-avatar-sky-ink'
  } else {
    label = entity === 'memory' ? memoriesCopy.privacy.sharedMemory : memoriesCopy.privacy.shared
    toneClass = 'bg-primary-soft text-primary-strong'
  }

  const stackItems = access.preview.map((person, index) => ({
    id: `${person.displayName}-${String(index)}`,
    label: person.displayName,
    avatarUrl: person.avatarUrl,
  }))
  const names = access.preview.map((person) => person.displayName)

  return (
    <div className="flex min-w-0 items-center justify-between gap-2">
      <span
        className={`inline-flex min-w-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium ${toneClass}`}
      >
        {isPrivateIcon ? (
          <LockIcon size={12} className="flex-none" />
        ) : (
          <UsersIcon size={12} className="flex-none" />
        )}
        <span className="truncate">{label}</span>
      </span>
      {showAvatars && access.peopleCount > 0 ? (
        <AvatarStack
          items={stackItems}
          totalCount={access.peopleCount}
          ariaLabel={memoriesCopy.privacy.viewersLabel(names, access.peopleCount)}
        />
      ) : null}
    </div>
  )
}
