import type { Metadata } from 'next'
import { Suspense } from 'react'
import { Spinner } from '@/components/atoms/Spinner'
import { appCopy } from '@/lib/app-copy'
import { PersonProfileView } from '@/features/persons/components/PersonProfileView'
import {
  PersonNotFoundState,
  PersonsErrorState,
} from '@/features/persons/components/PersonsGridStates'
import { personsCopy } from '@/features/persons/copy'
import { loadPersonDetailData } from '@/features/persons/queries'

export const metadata: Metadata = {
  title: personsCopy.meta.detailTitle,
}

async function PersonDetailContent({ params }: { params: Promise<{ personId: string }> }) {
  const { personId } = await params
  const loaded = await loadPersonDetailData(personId)

  switch (loaded.status) {
    case 'not_found':
      return <PersonNotFoundState />
    case 'error':
      return <PersonsErrorState />
    case 'ok':
      return (
        <PersonProfileView
          initialPerson={loaded.person}
          initialTags={loaded.tags}
          initialMemories={loaded.memories}
        />
      )
  }
}

export default function PersonDetailPage({ params }: { params: Promise<{ personId: string }> }) {
  return (
    <Suspense
      fallback={
        <p role="status" className="flex items-center gap-2 text-muted">
          <Spinner />
          {appCopy.loading}
        </p>
      }
    >
      <PersonDetailContent params={params} />
    </Suspense>
  )
}
