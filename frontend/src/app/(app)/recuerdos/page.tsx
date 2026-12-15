import type { Metadata } from 'next'
import { Suspense } from 'react'
import { MemoriesRootView } from '@/features/memories/components/MemoriesRootView'
import { MemoriesLoadingSkeleton } from '@/features/memories/components/MemoriesStates'
import { MemoriesTimelineView } from '@/features/memories/components/MemoriesTimelineView'
import { memoriesCopy } from '@/features/memories/copy'
import { loadMemoriesRootData, loadMemoriesTimelineData } from '@/features/memories/queries'
import { readMemoriesViewParams } from '@/features/memories/schemas'

export const metadata: Metadata = {
  title: memoriesCopy.meta.listTitle,
}

type SearchParamsPromise = Promise<Record<string, string | string[] | undefined>>

async function MemoriesPageContent({ searchParams }: { searchParams: SearchParamsPromise }) {
  const params = readMemoriesViewParams(await searchParams)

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
