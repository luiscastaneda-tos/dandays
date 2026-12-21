import { BrandLogo } from '@/components/atoms/BrandLogo'
import { ButtonLink } from '@/components/atoms/Link'
import { appCopy } from '@/lib/app-copy'
import { brandAssets } from '@/lib/brand'
import { routes } from '@/lib/routes'
import { publicMemoryCopy } from '@/features/public-memory/copy'

const { footer } = publicMemoryCopy

export function PublicMemoryFooter() {
  return (
    <footer className="border-t border-line-soft bg-canvas">
      <div className="mx-auto flex max-w-[1040px] flex-col items-start justify-between gap-6 px-5 py-10 sm:flex-row sm:items-center sm:px-8">
        <div className="flex flex-col gap-3">
          <BrandLogo {...brandAssets.symbol} alt={appCopy.name} size="sm" className="self-start" />
          <p className="m-0 max-w-md text-sm leading-relaxed text-ink-soft">{footer.tagline}</p>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
            <span title={footer.comingSoonTitle}>{footer.pendingLinks[0]}</span>
            <span aria-hidden="true">·</span>
            <span title={footer.comingSoonTitle}>{footer.pendingLinks[1]}</span>
          </div>
        </div>

        <ButtonLink href={routes.signup} variant="primary" className="w-full sm:w-auto">
          {footer.signupCta}
        </ButtonLink>
      </div>
    </footer>
  )
}
