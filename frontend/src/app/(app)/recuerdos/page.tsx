import type { Metadata } from 'next'
import { Suspense } from 'react'
import { MemoriesRootView } from '@/features/memories/components/MemoriesRootView'
import { MemoriesSearchPageView } from '@/features/memories/components/MemoriesSearchPageView'
import { MemoriesLoadingSkeleton } from '@/features/memories/components/MemoriesStates'
import { MemoriesTimelineView } from '@/features/memories/components/MemoriesTimelineView'
import { memoriesCopy } from '@/features/memories/copy'
import {
  loadMemoriesRootData,
  loadMemoriesSearchData,
  loadMemoriesTimelineData,
} from '@/features/memories/queries'
import { readMemoriesSearchParams, readMemoriesViewParams } from '@/features/memories/schemas'

export const metadata: Metadata = {
  title: memoriesCopy.meta.listTitle,
}

type SearchParamsPromise = Promise<Record<string, string | string[] | undefined>>

async function MemoriesPageContent({ searchParams }: { searchParams: SearchParamsPromise }) {
  const rawParams = await searchParams
  const search = readMemoriesSearchParams(rawParams)

  if (search.query !== '') {
    const loaded = await loadMemoriesSearchData(search.query, search.scope)
    return (
      <MemoriesSearchPageView
        initialQuery={search.query}
        initialScope={search.scope}
        initialStatus={loaded.status}
        initialData={loaded.status === 'ok' ? loaded.data : null}
      />
    )
  }

  const params = readMemoriesViewParams(rawParams)

  if (params.view === 'timeline') {
    const loaded = await loadMemoriesTimelineData({
      ...(params.year !== undefined ? { year: params.year } : {}),
      ...(params.folderId !== undefined ? { folderId: params.folderId } : {}),
    })
    return (
      <MemoriesTimelineView
        key={`${String(params.year ?? 'all')}-${params.folderId ?? 'all'}`}
        initialStatus={loaded.status}
        folders={loaded.status === 'ok' ? loaded.folders : []}
        years={loaded.status === 'ok' ? loaded.years : []}
        initialMemories={loaded.status === 'ok' ? loaded.memories : { items: [], nextCursor: null }}
        selectedYear={params.year}
        selectedFolderId={params.folderId}
      />
    )
  }

  const loaded = await loadMemoriesRootData()

  return (
    <MemoriesRootView
      initialStatus={loaded.status}
      folders={loaded.status === 'ok' ? loaded.folders : []}
      recentMemories={loaded.status === 'ok' ? loaded.recentMemories : []}
      folderOptions={loaded.status === 'ok' ? loaded.folderOptions : []}
    />
  )
}

export default function MemoriesPage({ searchParams }: { searchParams: SearchParamsPromise }) {
  return (
    <Suspense fallback={<MemoriesLoadingSkeleton />}>
      <MemoriesPageContent searchParams={searchParams} />
    </Suspense>
  )
}
