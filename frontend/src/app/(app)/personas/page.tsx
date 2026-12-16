import type { Metadata } from 'next'
import { Suspense } from 'react'
import { PersonsLoadingSkeleton } from '@/features/persons/components/PersonsGridStates'
import { PersonsNetworkView } from '@/features/persons/components/PersonsNetworkView'
import { PersonsView } from '@/features/persons/components/PersonsView'
import { personsCopy } from '@/features/persons/copy'
import { loadPersonsGraphData, loadPersonsPageData } from '@/features/persons/queries'
import { readPersonsFilters } from '@/features/persons/schemas'

export const metadata: Metadata = {
  title: personsCopy.meta.listTitle,
}

type SearchParamsRecord = Record<string, string | string[] | undefined>

function readParam(value: string | string[] | undefined): string | null {
  if (typeof value === 'string') {
    const trimmed = value.trim()
    return trimmed === '' ? null : trimmed
  }
  if (Array.isArray(value) && typeof value[0] === 'string') {
    const trimmed = value[0].trim()
    return trimmed === '' ? null : trimmed
  }
  return null
}

async function PersonsContent({ searchParams }: { searchParams: Promise<SearchParamsRecord> }) {
  const params = await searchParams
  const filters = readPersonsFilters(params)

  if (readParam(params.vista) === 'red') {
    const loaded = await loadPersonsGraphData(filters.tagId)
    return (
      <PersonsNetworkView
        initialStatus={loaded.status}
        initialGraph={loaded.status === 'ok' ? loaded.graph : null}
        initialTags={loaded.status === 'ok' ? loaded.tags : []}
        activeTagId={loaded.status === 'ok' ? loaded.activeTagId : filters.tagId}
        initialSelectedPersonId={readParam(params.persona)}
      />
    )
  }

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
