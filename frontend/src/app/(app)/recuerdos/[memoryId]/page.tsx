import type { Metadata } from 'next'
import { Suspense } from 'react'
import { MemoryDetailView } from '@/features/memories/components/MemoryDetailView'
import {
  MemoriesLoadingSkeleton,
  MemoriesNotFoundState,
} from '@/features/memories/components/MemoriesStates'
import { memoriesCopy } from '@/features/memories/copy'
import { loadMemoryDetailData } from '@/features/memories/queries'
import { readPhotoParam } from '@/features/memories/schemas'

export const metadata: Metadata = {
  title: memoriesCopy.meta.listTitle,
}

type SearchParamsRecord = Record<string, string | string[] | undefined>

async function MemoryDetailContent({
  params,
  searchParams,
}: {
  params: Promise<{ memoryId: string }>
  searchParams: Promise<SearchParamsRecord>
}) {
  const [{ memoryId }, rawSearch] = await Promise.all([params, searchParams])
  const photoId = readPhotoParam(rawSearch)
  const loaded = await loadMemoryDetailData(memoryId)

  if (loaded.status === 'not_found') {
    return (
      <MemoriesNotFoundState
        title={memoriesCopy.memoryDetail.notFoundTitle}
        description={memoriesCopy.memoryDetail.notFoundDescription}
      />
    )
  }

  if (loaded.status === 'error') {
    return (
      <MemoriesNotFoundState
        title={memoriesCopy.root.loadError.title}
        description={memoriesCopy.root.loadError.description}
      />
    )
  }

  return (
    <MemoryDetailView
      memory={loaded.memory}
      mediaItems={loaded.media.items}
      folderOptions={loaded.folderOptions}
      initialPhotoId={photoId}
    />
  )
}

export default function MemoryDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ memoryId: string }>
  searchParams: Promise<SearchParamsRecord>
}) {
  return (
    <Suspense fallback={<MemoriesLoadingSkeleton />}>
      <MemoryDetailContent params={params} searchParams={searchParams} />
    </Suspense>
  )
}
