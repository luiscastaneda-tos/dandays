import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import {
  MemoriesErrorState,
  MemoriesLoadingSkeleton,
} from '@/features/memories/components/MemoriesStates'
import { MemoryGalleryView } from '@/features/memories/components/MemoryGalleryView'
import { memoriesCopy } from '@/features/memories/copy'
import { loadMemoryGalleryData } from '@/features/memories/queries'
import { readPhotoParam } from '@/features/memories/schemas'

export const metadata: Metadata = {
  title: memoriesCopy.gallery.metaTitle,
}

type SearchParamsRecord = Record<string, string | string[] | undefined>

async function MemoryGalleryContent({
  params,
  searchParams,
}: {
  params: Promise<{ memoryId: string }>
  searchParams: Promise<SearchParamsRecord>
}) {
  const [{ memoryId }, rawSearch] = await Promise.all([params, searchParams])
  const photoId = readPhotoParam(rawSearch)
  const loaded = await loadMemoryGalleryData(memoryId)

  if (loaded.status === 'not_found') {
    notFound()
  }

  if (loaded.status === 'error') {
    return <MemoriesErrorState />
  }

  return (
    <MemoryGalleryView memory={loaded.memory} initialMedia={loaded.media} activePhotoId={photoId} />
  )
}

export default function MemoryGalleryPage({
  params,
  searchParams,
}: {
  params: Promise<{ memoryId: string }>
  searchParams: Promise<SearchParamsRecord>
}) {
  return (
    <Suspense fallback={<MemoriesLoadingSkeleton />}>
      <MemoryGalleryContent params={params} searchParams={searchParams} />
    </Suspense>
  )
}
