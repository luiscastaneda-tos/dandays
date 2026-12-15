import type { Metadata } from 'next'
import { Suspense } from 'react'
import { PersonsLoadingSkeleton } from '@/features/persons/components/PersonsGridStates'
import { PersonsView } from '@/features/persons/components/PersonsView'
import { personsCopy } from '@/features/persons/copy'
import { loadPersonsPageData } from '@/features/persons/queries'
import { readPersonsFilters } from '@/features/persons/schemas'

export const metadata: Metadata = {
  title: personsCopy.meta.listTitle,
}

type SearchParamsRecord = Record<string, string | string[] | undefined>

async function PersonsContent({ searchParams }: { searchParams: Promise<SearchParamsRecord> }) {
  const filters = readPersonsFilters(await searchParams)
  const loaded = await loadPersonsPageData(filters)

  return (
    <PersonsView
      initialStatus={loaded.status}
      initialPersons={loaded.status === 'ok' ? loaded.persons : null}
      initialTags={loaded.status === 'ok' ? loaded.tags : []}
      filters={filters}
    />
  )
}

export default function PersonsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParamsRecord>
}) {
  return (
    <Suspense fallback={<PersonsLoadingSkeleton />}>
      <PersonsContent searchParams={searchParams} />
    </Suspense>
  )
}
