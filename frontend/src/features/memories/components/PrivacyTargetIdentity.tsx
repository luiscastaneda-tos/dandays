'use client'

import { Avatar } from '@/components/atoms/Avatar'
import { avatarToneFor } from '@/components/atoms/avatar-tone'
import { UsersIcon } from '@/components/atoms/icons'
import { memoriesCopy } from '@/features/memories/copy'
import type { GrantTargetItem } from '@/features/memories/types'
import { initialsOf } from '@/lib/initials'

export function TargetIdentity({ target }: { target: GrantTargetItem }) {
  const { share } = memoriesCopy
  if (target.type === 'tag') {
    return (
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="inline-flex size-8 flex-none items-center justify-center rounded-full bg-primary-soft text-primary">
          <UsersIcon size={15} />
        </span>
        <div className="min-w-0">
          <p className="m-0 truncate text-sm font-medium text-ink">#{target.name}</p>
          <p className="m-0 truncate text-xs text-muted">{share.tagBadge(target.personCount)}</p>
        </div>
      </div>
    )
  }
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <Avatar
        src={target.avatarUrl}
        alt={target.displayName}
        initials={initialsOf(target.displayName)}
        tone={avatarToneFor(target.id)}
        size="xs"
      />
      <div className="min-w-0">
        <p className="m-0 truncate text-sm font-medium text-ink">{target.displayName}</p>
        {!target.linked ? (
          <p className="m-0 truncate text-[11px] text-warning">{share.unlinkedNote}</p>
        ) : null}
      </div>
    </div>
  )
}
