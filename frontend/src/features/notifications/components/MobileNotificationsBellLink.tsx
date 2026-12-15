'use client'

import NextLink from 'next/link'
import { usePathname } from 'next/navigation'
import { BellIcon } from '@/components/atoms/icons'
import { routes } from '@/lib/routes'
import { notificationsCopy } from '@/features/notifications/copy'
import { useNotifications } from '@/providers/NotificationsProvider'

export function MobileNotificationsBellLink() {
  const pathname = usePathname()
  const { unreadCount } = useNotifications()
  const { bell } = notificationsCopy
  const isActive = pathname === routes.notifications

  return (
    <NextLink
      href={routes.notifications}
      aria-label={bell.label(unreadCount)}
      aria-current={isActive ? 'page' : undefined}
      className={`relative inline-flex size-9 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
        isActive
          ? 'bg-primary-soft text-primary-strong'
          : 'text-ink-soft hover:bg-surface-hover hover:text-ink'
      }`}
    >
      <BellIcon size={20} />
      {unreadCount > 0 ? (
        <span className="absolute -top-0.5 -right-0.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-primary px-1 text-[10px] leading-none font-bold text-on-primary">
          {bell.badge(unreadCount)}
        </span>
      ) : null}
    </NextLink>
  )
}
