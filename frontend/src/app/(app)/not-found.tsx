import type { Metadata } from 'next'
import { CompassIcon, HomeIcon } from '@/components/atoms/icons'
import { ButtonLink } from '@/components/atoms/Link'
import { StatusIcon, StatusNote, StatusText } from '@/components/molecules/StatusPanel'
import { appCopy } from '@/lib/app-copy'
import { routes } from '@/lib/routes'

const { notFound } = appCopy

export const metadata: Metadata = {
  title: notFound.metaTitle,
  robots: { index: false, follow: false },
}

export default function AppNotFound() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-4 py-14 text-center">
      <div className="flex w-full max-w-md flex-col items-center gap-4">
        <StatusIcon tone="brand">
          <CompassIcon size={24} />
        </StatusIcon>
        <h1 className="m-0 font-serif text-[32px] leading-tight font-medium tracking-[-0.02em] text-ink sm:text-[38px]">
          {notFound.title}
        </h1>
        <StatusText>{notFound.text}</StatusText>
        <div className="mt-2 flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row">
          <ButtonLink href={routes.home} size="sm" className="w-full sm:w-auto">
            <HomeIcon size={16} />
            {notFound.backHome}
          </ButtonLink>
          <ButtonLink
            href={routes.memories}
            variant="secondary"
            size="sm"
            className="w-full sm:w-auto"
          >
            {notFound.goMemories}
          </ButtonLink>
        </div>
        <StatusNote>{notFound.appNote}</StatusNote>
      </div>
    </div>
  )
}
