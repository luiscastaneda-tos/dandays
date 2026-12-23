import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { Spinner } from '@/components/atoms/Spinner'
import { appCopy } from '@/lib/app-copy'
import { PersonProfileView } from '@/features/persons/components/PersonProfileView'
import { PersonsErrorState } from '@/features/persons/components/PersonsGridStates'
import { personsCopy } from '@/features/persons/copy'
import { getPersonRelations, loadPersonDetailData } from '@/features/persons/queries'

export const metadata: Metadata = {
  title: personsCopy.meta.detailTitle,
}

async function PersonDetailContent({ params }: { params: Promise<{ personId: string }> }) {
  const { personId } = await params
  const [loaded, relationsLoaded] = await Promise.all([
    loadPersonDetailData(personId),
    getPersonRelations(personId),
  ])

  switch (loaded.status) {
    case 'not_found':
      notFound()
    case 'error':
      return <PersonsErrorState />
    case 'ok':
      return (
        <PersonProfileView
          initialPerson={loaded.person}
          initialTags={loaded.tags}
          initialMemories={loaded.memories}
          initialRelations={relationsLoaded.status === 'ok' ? relationsLoaded.data.items : []}
          initialRelationsError={relationsLoaded.status === 'error'}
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
