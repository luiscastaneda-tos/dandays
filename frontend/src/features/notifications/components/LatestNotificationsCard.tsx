'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { SparkleIcon } from '@/components/atoms/icons'
import { TextLink } from '@/components/atoms/Link'
import { DashboardCard } from '@/components/molecules/DashboardCard'
import { RetryPanel } from '@/components/molecules/RetryPanel'
import { routes } from '@/lib/routes'
import { NotificationRow } from '@/features/notifications/components/NotificationRow'
import { notificationsCopy } from '@/features/notifications/copy'
import { useNotificationActions } from '@/features/notifications/hooks/useNotificationActions'
import type { NotificationItem } from '@/features/notifications/types'

const TITLE_ID = 'today-latest-notifications-title'

export function LatestNotificationsCard({ items }: { items: readonly NotificationItem[] | null }) {
  const router = useRouter()
  const { latest } = notificationsCopy
  const [readAtById, setReadAtById] = useState<Readonly<Record<string, string>>>({})

  const {
    handleSelect,
    handleAcceptRequest,
    handleDeclineRequest,
    handleAcceptFamilyInvitation,
    handleDeclineFamilyInvitation,
  } = useNotificationActions({
    isAlreadyRead: (item) => readAtById[item.id] !== undefined,
    onMarkReadOptimistic: (item, readAt) =>
      setReadAtById((current) => ({ ...current, [item.id]: readAt })),
    onDeclined: () => router.refresh(),
    onFamilyResolved: () => router.refresh(),
  })

  const visible =
    items?.map((item) => {
      const optimisticReadAt = readAtById[item.id]
      return optimisticReadAt !== undefined && item.readAt === null
        ? { ...item, readAt: optimisticReadAt }
        : item
    }) ?? null

  return (
    <DashboardCard
      id={TITLE_ID}
      icon={<SparkleIcon size={15} />}
      title={latest.title}
      action={
        visible !== null && visible.length > 0 ? (
          <TextLink href={routes.notifications} className="text-sm font-semibold">
            {latest.seeAll}
          </TextLink>
        ) : undefined
      }
    >
      {visible === null ? (
        <RetryPanel message={latest.loadError} retryLabel={latest.retry} />
      ) : visible.length === 0 ? (
        <p className="m-0 rounded-2xl bg-canvas px-4 py-4 text-sm text-muted">{latest.empty}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {visible.map((item) => (
            <NotificationRow
              key={item.id}
              item={item}
              compact
              onSelect={handleSelect}
              onAcceptRequest={handleAcceptRequest}
              onDeclineRequest={handleDeclineRequest}
              onAcceptFamilyInvitation={handleAcceptFamilyInvitation}
              onDeclineFamilyInvitation={handleDeclineFamilyInvitation}
            />
          ))}
        </ul>
      )}
    </DashboardCard>
  )
}
