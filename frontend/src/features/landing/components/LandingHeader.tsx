import NextLink from 'next/link'
import { BrandLogo } from '@/components/atoms/BrandLogo'
import { ArrowRightIcon } from '@/components/atoms/icons'
import { ButtonLink } from '@/components/atoms/Link'
import { appCopy } from '@/lib/app-copy'
import { brandAssets } from '@/lib/brand'
import { routes } from '@/lib/routes'
import { landingCopy } from '@/features/landing/copy'

const { header } = landingCopy

export function LandingHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-line-soft bg-surface/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
        <NextLink
          href={routes.home}
          aria-label={appCopy.name}
          className="inline-flex items-center rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <BrandLogo {...brandAssets.full} alt={appCopy.name} size="sm" />
        </NextLink>

        <nav aria-label={header.navLabel} className="hidden items-center gap-7 md:flex">
          <NextLink
            href="#como-funciona"
            className="text-sm font-medium text-ink-soft no-underline transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {header.howItWorks}
          </NextLink>
          <NextLink
            href="#privacidad"
            className="text-sm font-medium text-ink-soft no-underline transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {header.privacy}
          </NextLink>
          <NextLink
            href="#planes"
            className="text-sm font-medium text-ink-soft no-underline transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {header.plans}
          </NextLink>
        </nav>

        <div className="flex items-center gap-2 sm:gap-3">
          <ButtonLink
            href={routes.signup}
            variant="secondary"
            size="sm"
            className="hidden sm:inline-flex"
          >
            {header.signup}
          </ButtonLink>
          <ButtonLink href={routes.login} variant="primary" size="sm">
            <span>{header.login}</span>
            <ArrowRightIcon size={16} />
          </ButtonLink>
        </div>
      </div>
    </header>
  )
}
