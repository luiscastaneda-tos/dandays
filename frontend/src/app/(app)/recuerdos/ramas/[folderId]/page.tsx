import type { Metadata } from 'next'
import { Suspense } from 'react'
import { FolderDetailView } from '@/features/memories/components/FolderDetailView'
import {
  MemoriesLoadingSkeleton,
  MemoriesNotFoundState,
} from '@/features/memories/components/MemoriesStates'
import { memoriesCopy } from '@/features/memories/copy'
import { loadFolderDetailData } from '@/features/memories/queries'
import { readMemorySort } from '@/features/memories/schemas'

export const metadata: Metadata = {
  title: memoriesCopy.meta.listTitle,
}

type SearchParamsRecord = Record<string, string | string[] | undefined>

async function FolderDetailContent({
  params,
  searchParams,
}: {
  params: Promise<{ folderId: string }>
  searchParams: Promise<SearchParamsRecord>
}) {
  const [{ folderId }, rawSearch] = await Promise.all([params, searchParams])
  const sort = readMemorySort(rawSearch)
  const loaded = await loadFolderDetailData(folderId, sort)

  if (loaded.status === 'not_found') {
    return (
      <MemoriesNotFoundState
        title={memoriesCopy.folderDetail.notFoundTitle}
        description={memoriesCopy.folderDetail.notFoundDescription}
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
    <FolderDetailView
      folder={loaded.folder}
      subfolders={loaded.subfolders}
      initialMemories={loaded.memories}
      sort={sort}
      folderOptions={loaded.folderOptions}
    />
  )
}

export default function FolderDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ folderId: string }>
  searchParams: Promise<SearchParamsRecord>
}) {
  return (
    <Suspense fallback={<MemoriesLoadingSkeleton />}>
      <FolderDetailContent params={params} searchParams={searchParams} />
    </Suspense>
  )
}
