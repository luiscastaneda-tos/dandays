import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { PublicMemoryErrorState } from '@/features/public-memory/components/PublicMemoryErrorState'
import { PublicMemoryFooter } from '@/features/public-memory/components/PublicMemoryFooter'
import { PublicMemoryHeader } from '@/features/public-memory/components/PublicMemoryHeader'
import { PublicMemoryLoadingSkeleton } from '@/features/public-memory/components/PublicMemoryLoadingSkeleton'
import { PublicMemoryView } from '@/features/public-memory/components/PublicMemoryView'
import { publicMemoryCopy } from '@/features/public-memory/copy'
import { getPublicMemory } from '@/features/public-memory/queries'

type SearchParamsRecord = Record<string, string | string[] | undefined>

function readPhotoParam(rawSearch: SearchParamsRecord): string | null {
  const value = rawSearch.foto
  const candidate = Array.isArray(value) ? value[0] : value
  if (candidate === undefined) {
    return null
  }
  const trimmed = candidate.trim()
  return trimmed === '' ? null : trimmed
}

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: {
      absolute: publicMemoryCopy.meta.title,
    },
    description: publicMemoryCopy.meta.description,
    robots: { index: false, follow: false },
    referrer: 'no-referrer',
    openGraph: {
      title: publicMemoryCopy.meta.title,
      description: publicMemoryCopy.meta.description,
      type: 'website',
    },
  }
}

async function PublicMemoryPageContent({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>
  searchParams: Promise<SearchParamsRecord>
}) {
  const [{ token }, rawSearch] = await Promise.all([params, searchParams])
  const initialPhotoId = readPhotoParam(rawSearch)
  const result = await getPublicMemory(token)

  if (result.status === 'not_found') {
    notFound()
  }

  if (result.status === 'rate_limited' || result.status === 'error') {
    return (
      <div className="flex min-h-dvh flex-col bg-surface text-ink">
        <PublicMemoryHeader />
        <main className="mx-auto flex w-full max-w-[1040px] flex-1 items-center justify-center px-5 py-10 sm:px-8">
          <PublicMemoryErrorState
            retryAfterSeconds={
              result.status === 'rate_limited' ? result.retryAfterSeconds : undefined
            }
          />
        </main>
        <PublicMemoryFooter />
      </div>
    )
  }

  return (
    <PublicMemoryView token={token} initialData={result.data} initialPhotoId={initialPhotoId} />
  )
}

export default function PublicMemoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>
  searchParams: Promise<SearchParamsRecord>
}) {
  return (
    <Suspense fallback={<PublicMemoryLoadingSkeleton />}>
      <PublicMemoryPageContent params={params} searchParams={searchParams} />
    </Suspense>
  )
}
