'use client'

import { Avatar } from '@/components/atoms/Avatar'
import { avatarToneFor } from '@/components/atoms/avatar-tone'
import { initialsOf } from '@/lib/initials'

export type AvatarStackItem = {
  id: string
  label: string
  avatarUrl: string | null
}

type AvatarStackProps = {
  items: readonly AvatarStackItem[]
  totalCount: number
  ariaLabel: string
  maxVisible?: number
}

export function AvatarStack({ items, totalCount, ariaLabel, maxVisible = 3 }: AvatarStackProps) {
  if (totalCount <= 0 && items.length === 0) {
    return null
  }

  const visible = items.slice(0, maxVisible)
  const overflow = Math.max(0, totalCount - visible.length)

  return (
    <div
      role="img"
      aria-label={ariaLabel}
      className="inline-flex flex-none items-center -space-x-2"
    >
      {visible.map((item) => (
        <Avatar
          key={item.id}
          src={item.avatarUrl}
          alt={item.label}
          initials={initialsOf(item.label)}
          tone={avatarToneFor(item.id)}
          size="xs"
          className="size-6 text-[10px] ring-2 ring-surface"
        />
      ))}
      {overflow > 0 ? (
        <span className="inline-flex size-6 flex-none items-center justify-center rounded-full bg-canvas text-[10px] font-semibold text-ink-soft ring-2 ring-surface">
          +{overflow}
        </span>
      ) : null}
    </div>
  )
}
