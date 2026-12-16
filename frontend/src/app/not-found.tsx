import type { Metadata } from 'next'
import { Suspense } from 'react'
import { BrandLogo } from '@/components/atoms/BrandLogo'
import { CompassIcon, HomeIcon } from '@/components/atoms/icons'
import { ActionLink, ButtonLink } from '@/components/atoms/Link'
import { StatusIcon, StatusText } from '@/components/molecules/StatusPanel'
import { appCopy } from '@/lib/app-copy'
import { brandAssets } from '@/lib/brand'
import { routes } from '@/lib/routes'
import { getSessionUser } from '@/lib/supabase/session'

const { notFound } = appCopy

export const metadata: Metadata = {
  title: notFound.metaTitle,
  robots: { index: false, follow: false },
}

async function RootNotFoundActions() {
  const user = await getSessionUser()

  if (user !== null) {
    return (
      <div className="mt-2 flex flex-col gap-2.5">
        <ButtonLink href={routes.home} className="w-full">
          <HomeIcon size={16} />
          {notFound.backHome}
        </ButtonLink>
        <ButtonLink href={routes.memories} variant="secondary" className="w-full">
          {notFound.goMemories}
        </ButtonLink>
      </div>
    )
  }

  return (
    <div className="mt-2 flex flex-col items-center gap-1.5">
      <ButtonLink href={routes.login} className="w-full">
        {notFound.goLogin}
      </ButtonLink>
      <ActionLink href={routes.signup} className="font-semibold">
        {notFound.goSignup}
      </ActionLink>
    </div>
  )
}

export default function RootNotFound() {
  return (
    <div className="flex min-h-dvh flex-col bg-canvas text-ink">
      <header className="px-6 pt-6">
        <BrandLogo {...brandAssets.full} alt={appCopy.name} size="sm" />
      </header>
      <main className="flex flex-1 items-center justify-center px-5 py-10">
        <section
          aria-labelledby="root-not-found-title"
          className="flex w-full max-w-[440px] flex-col gap-4 rounded-card border border-line-soft bg-surface p-7 sm:p-10"
        >
          <StatusIcon tone="brand">
            <CompassIcon size={24} />
          </StatusIcon>
          <h1
            id="root-not-found-title"
            className="m-0 font-serif text-[32px] leading-tight font-medium tracking-[-0.02em] text-ink"
          >
            {notFound.title}
          </h1>
          <StatusText>{notFound.text}</StatusText>
          <Suspense
            fallback={
              <div className="mt-2 flex flex-col items-center gap-1.5">
                <ButtonLink href={routes.login} className="w-full">
                  {notFound.goLogin}
                </ButtonLink>
                <ActionLink href={routes.signup} className="font-semibold">
                  {notFound.goSignup}
                </ActionLink>
              </div>
            }
          >
            <RootNotFoundActions />
          </Suspense>
        </section>
      </main>
    </div>
  )
}
