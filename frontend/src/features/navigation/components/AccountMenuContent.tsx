'use client'

import NextLink from 'next/link'
import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'
import { Avatar } from '@/components/atoms/Avatar'
import {
  HelpCircleIcon,
  LockIcon,
  MessageSquareIcon,
  ShieldIcon,
  StarIcon,
  UserIcon,
} from '@/components/atoms/icons'
import { formatStorageBytes } from '@/lib/format-bytes'
import { initialsOf } from '@/lib/initials'
import { routes } from '@/lib/routes'
import { navigationCopy } from '@/features/navigation/copy'
import { useProfile } from '@/providers/ProfileProvider'

type AccountMenuRowProps = {
  href: string
  icon: ReactNode
  label: string
  active: boolean
  onNavigate?: () => void
}

function AccountMenuRow({ href, icon, label, active, onNavigate }: AccountMenuRowProps) {
  return (
    <NextLink
      href={href}
      aria-current={active ? 'page' : undefined}
      onClick={onNavigate}
      className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
        active
          ? 'bg-primary-soft font-semibold text-primary-strong'
          : 'font-medium text-ink-soft hover:bg-surface-hover hover:text-ink'
      }`}
    >
      <span className={active ? 'text-primary' : 'text-muted'}>{icon}</span>
      <span>{label}</span>
    </NextLink>
  )
}

export function AccountMenuContent({
  signOutSlot,
  onNavigate,
}: {
  signOutSlot: ReactNode
  onNavigate?: () => void
}) {
  const pathname = usePathname()
  const profile = useProfile()
  const { accountMenu } = navigationCopy
  const { usedBytes, limitBytes } = profile.account.storage
  const ratio = limitBytes > 0 ? Math.min(100, Math.round((usedBytes / limitBytes) * 100)) : 0
  const usedLabel = formatStorageBytes(usedBytes)
  const limitLabel = formatStorageBytes(limitBytes)

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3 px-1">
        <Avatar
          src={profile.avatarUrl}
          alt={profile.displayName}
          initials={initialsOf(profile.displayName)}
          size="sm"
        />
        <div className="min-w-0 flex-1">
          <p className="m-0 truncate text-sm font-semibold text-ink">{profile.displayName}</p>
          <p className="m-0 truncate text-xs text-muted">@{profile.username}</p>
        </div>
      </div>

      <div className="rounded-2xl bg-canvas p-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="rounded-full bg-primary px-2.5 py-0.5 text-[11px] font-semibold text-on-primary">
            {accountMenu.planPrefix} {profile.account.plan.name}
          </span>
          <NextLink
            href={routes.accountBilling}
            onClick={onNavigate}
            className="rounded-sm text-xs font-semibold text-primary transition-colors hover:text-primary-hover hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {accountMenu.upgrade}
          </NextLink>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-line-soft">
          <div className="h-full rounded-full bg-primary" style={{ width: `${String(ratio)}%` }} />
        </div>
        <p className="mt-1.5 mb-0 text-xs text-muted">
          {accountMenu.storageUsage(usedLabel, limitLabel)}
        </p>
      </div>

      <div className="flex flex-col gap-0.5">
        <AccountMenuRow
          href={routes.accountProfile}
          icon={<UserIcon size={17} />}
          label={accountMenu.profile}
          active={pathname === routes.accountProfile}
          onNavigate={onNavigate}
        />
        <AccountMenuRow
          href={routes.accountSecurity}
          icon={<ShieldIcon size={17} />}
          label={accountMenu.security}
          active={pathname === routes.accountSecurity}
          onNavigate={onNavigate}
        />
        <AccountMenuRow
          href={routes.accountPrivacy}
          icon={<LockIcon size={17} />}
          label={accountMenu.privacy}
          active={pathname === routes.accountPrivacy}
          onNavigate={onNavigate}
        />
        <AccountMenuRow
          href={routes.accountBilling}
          icon={<StarIcon size={17} />}
          label={accountMenu.billing}
          active={pathname === routes.accountBilling}
          onNavigate={onNavigate}
        />
      </div>

      <div className="h-px bg-divider-soft" />

      <div className="flex flex-col gap-0.5">
        <AccountMenuRow
          href={routes.accountHelp}
          icon={<HelpCircleIcon size={17} />}
          label={accountMenu.help}
          active={pathname === routes.accountHelp}
          onNavigate={onNavigate}
        />
        <AccountMenuRow
          href={routes.accountFeedback}
          icon={<MessageSquareIcon size={17} />}
          label={accountMenu.feedback}
          active={pathname === routes.accountFeedback}
          onNavigate={onNavigate}
        />
      </div>

      <div className="h-px bg-divider-soft" />

      {signOutSlot}
    </div>
  )
}
