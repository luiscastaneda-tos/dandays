import type { Metadata } from 'next'
import { Suspense } from 'react'
import {
  MemoriesErrorState,
  MemoriesLoadingSkeleton,
} from '@/features/memories/components/MemoriesStates'
import {
  SharedByOwnerView,
  SharedOwnerNotFoundState,
} from '@/features/memories/components/SharedByOwnerView'
import { memoriesCopy } from '@/features/memories/copy'
import { loadSharedByOwnerData } from '@/features/memories/queries'

export const metadata: Metadata = {
  title: memoriesCopy.shared.title,
}

async function SharedByOwnerContent({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params
  const loaded = await loadSharedByOwnerData(userId)

  switch (loaded.status) {
    case 'not_found':
      return <SharedOwnerNotFoundState />
    case 'error':
      return <MemoriesErrorState />
    case 'ok':
      return <SharedByOwnerView data={loaded.data} />
  }
}

export default function SharedByOwnerPage({ params }: { params: Promise<{ userId: string }> }) {
  return (
    <Suspense fallback={<MemoriesLoadingSkeleton />}>
      <SharedByOwnerContent params={params} />
    </Suspense>
  )
}
