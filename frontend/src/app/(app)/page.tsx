import type { Metadata } from 'next'
import { Suspense } from 'react'
import { DashboardCardSkeleton } from '@/components/molecules/DashboardCard'
import { getAppToday } from '@/lib/app-today'
import { OnThisDayCard } from '@/features/memories/components/OnThisDayCard'
import { SharedPreviewCard } from '@/features/memories/components/SharedPreviewCard'
import { loadOnThisDay, loadSharedGroupsData } from '@/features/memories/queries'
import { LatestNotificationsCard } from '@/features/notifications/components/LatestNotificationsCard'
import { loadLatestNotifications } from '@/features/notifications/queries'
import { UpcomingBirthdaysCard } from '@/features/persons/components/UpcomingBirthdaysCard'
import { loadUpcomingBirthdays } from '@/features/persons/queries'
import { TodayHeader } from '@/features/profile/components/TodayHeader'
import { profileCopy } from '@/features/profile/copy'

export const metadata: Metadata = {
  title: profileCopy.home.metaTitle,
}

async function TodayHeaderSection() {
  const today = await getAppToday()
  return <TodayHeader today={today} />
}

async function OnThisDaySection() {
  const today = await getAppToday()
  const loaded = await loadOnThisDay(today.isoDate)
  return (
    <OnThisDayCard
      initialData={loaded.status === 'ok' ? loaded.data : null}
      today={today.isoDate}
    />
  )
}

async function LatestNotificationsSection() {
  const loaded = await loadLatestNotifications()
  return <LatestNotificationsCard items={loaded.ok ? loaded.data.items : null} />
}

async function BirthdaysSection() {
  const today = await getAppToday()
  const loaded = await loadUpcomingBirthdays(today.isoDate)
  return <UpcomingBirthdaysCard items={loaded.status === 'ok' ? loaded.data.items : null} />
}

async function SharedSection() {
  const loaded = await loadSharedGroupsData()
  return <SharedPreviewCard data={loaded.status === 'ok' ? loaded.data : null} />
}

export default function TodayPage() {
  return (
    <div className="flex flex-1 flex-col gap-6 pb-24 md:pb-10">
      <Suspense fallback={<div aria-hidden="true" className="h-[88px]" />}>
        <TodayHeaderSection />
      </Suspense>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex min-w-0 flex-col gap-5">
          <Suspense fallback={<DashboardCardSkeleton lines={4} />}>
            <OnThisDaySection />
          </Suspense>
          <Suspense fallback={<DashboardCardSkeleton lines={4} />}>
            <LatestNotificationsSection />
          </Suspense>
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          <Suspense fallback={<DashboardCardSkeleton lines={3} />}>
            <BirthdaysSection />
          </Suspense>
          <Suspense fallback={<DashboardCardSkeleton lines={2} />}>
            <SharedSection />
          </Suspense>
        </div>
      </div>
    </div>
  )
}
