import type { Metadata } from 'next'
import { NotificationsPageView } from '@/features/notifications/components/NotificationsPageView'
import { notificationsCopy } from '@/features/notifications/copy'
import { getSentInvitations, loadNotificationsPage } from '@/features/notifications/queries'
import { parseUrlFilter, urlFilterToApiParam } from '@/features/notifications/types'

export const metadata: Metadata = {
  title: notificationsCopy.meta.title,
}

type NotificationsPageProps = {
  searchParams: Promise<{ filtro?: string }>
}

export default async function NotificationsPage({ searchParams }: NotificationsPageProps) {
  const params = await searchParams
  const filter = parseUrlFilter(params.filtro)

  if (filter === 'enviadas') {
    const [notificationsLoaded, sentLoaded] = await Promise.all([
      loadNotificationsPage('all'),
      getSentInvitations(),
    ])
    return (
      <NotificationsPageView
        key={filter}
        filter={filter}
        initialData={notificationsLoaded.ok ? notificationsLoaded.data : null}
        initialSentData={sentLoaded.ok ? sentLoaded.data : null}
      />
    )
  }

  const loaded = await loadNotificationsPage(urlFilterToApiParam(filter))

  return (
    <NotificationsPageView
      key={filter}
      filter={filter}
      initialData={loaded.ok ? loaded.data : null}
      initialSentData={null}
    />
  )
}
