import type { Metadata } from 'next'
import { Suspense } from 'react'
import { MemoriesLoadingSkeleton } from '@/features/memories/components/MemoriesStates'
import { SharedWithMeView } from '@/features/memories/components/SharedWithMeView'
import { memoriesCopy } from '@/features/memories/copy'
import { loadSharedGroupsData } from '@/features/memories/queries'

export const metadata: Metadata = {
  title: memoriesCopy.shared.title,
}

async function SharedWithMeContent() {
  const loaded = await loadSharedGroupsData()

  return (
    <SharedWithMeView
      initialStatus={loaded.status}
      initialData={loaded.status === 'ok' ? loaded.data : null}
    />
  )
}

export default function SharedWithMePage() {
  return (
    <Suspense fallback={<MemoriesLoadingSkeleton />}>
      <SharedWithMeContent />
    </Suspense>
  )
}
