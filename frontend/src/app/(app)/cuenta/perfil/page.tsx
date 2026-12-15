import type { Metadata } from 'next'
import { Suspense } from 'react'
import { maskEmail } from '@/lib/mask-email'
import { getSessionUser } from '@/lib/supabase/session'
import { MyProfileView } from '@/features/profile/components/MyProfileView'
import { profileCopy } from '@/features/profile/copy'

export const metadata: Metadata = {
  title: profileCopy.edit.metaTitle,
}

function ProfileLoadingSkeleton() {
  return (
    <div className="flex flex-1 flex-col gap-5" aria-busy="true">
      <div className="h-9 w-40 animate-pulse rounded-xl bg-line-soft" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex flex-col gap-5 rounded-card border border-line-soft bg-surface p-6">
          <div className="flex items-center gap-4">
            <div className="size-20 animate-pulse rounded-full bg-line-soft" />
            <div className="flex flex-col gap-2">
              <div className="h-4 w-36 animate-pulse rounded bg-line-soft" />
              <div className="h-3 w-52 animate-pulse rounded bg-line-soft" />
            </div>
          </div>
          <div className="h-12 w-full animate-pulse rounded-field bg-line-soft" />
          <div className="h-12 w-full animate-pulse rounded-field bg-line-soft" />
        </div>
        <div className="h-64 animate-pulse rounded-card bg-line-soft" />
      </div>
    </div>
  )
}

async function MyProfileContent() {
  const user = await getSessionUser()
  const maskedEmail = maskEmail(user?.email)

  return <MyProfileView maskedEmail={maskedEmail} />
}

export default function MyProfilePage() {
  return (
    <Suspense fallback={<ProfileLoadingSkeleton />}>
      <MyProfileContent />
    </Suspense>
  )
}
