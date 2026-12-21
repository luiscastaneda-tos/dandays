import type { Metadata } from 'next'
import { EyeOffIcon } from '@/components/atoms/icons'
import { ButtonLink } from '@/components/atoms/Link'
import { routes } from '@/lib/routes'
import { PublicMemoryFooter } from '@/features/public-memory/components/PublicMemoryFooter'
import { PublicMemoryHeader } from '@/features/public-memory/components/PublicMemoryHeader'
import { publicMemoryCopy } from '@/features/public-memory/copy'

const { notFound } = publicMemoryCopy

export const metadata: Metadata = {
  title: notFound.metaTitle,
  robots: { index: false, follow: false },
}

export default function PublicMemoryNotFound() {
  return (
    <div className="flex min-h-dvh flex-col bg-surface text-ink">
      <PublicMemoryHeader />
      <main className="mx-auto flex w-full max-w-[1040px] flex-1 items-center justify-center px-5 py-10 sm:px-8">
        <section
          aria-labelledby="public-memory-not-found-title"
          className="flex w-full max-w-[460px] flex-col items-center gap-4 rounded-card border border-line-soft bg-surface px-6 py-10 text-center sm:p-10"
        >
          <div
            aria-hidden="true"
            className="flex size-14 items-center justify-center rounded-full bg-primary-soft text-primary"
          >
            <EyeOffIcon size={24} />
          </div>
          <h1
            id="public-memory-not-found-title"
            className="m-0 font-serif text-[28px] leading-tight font-medium tracking-[-0.02em] text-ink sm:text-[32px]"
          >
            {notFound.title}
          </h1>
          <p className="m-0 text-[15px] leading-relaxed text-ink-soft">{notFound.description}</p>
          <ButtonLink href={routes.home} className="mt-2 w-full sm:w-auto">
            {notFound.cta}
          </ButtonLink>
        </section>
      </main>
      <PublicMemoryFooter />
    </div>
  )
}
