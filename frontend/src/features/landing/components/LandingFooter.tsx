import { BrandLogo } from '@/components/atoms/BrandLogo'
import { appCopy } from '@/lib/app-copy'
import { brandAssets } from '@/lib/brand'
import { landingCopy } from '@/features/landing/copy'

const { footer } = landingCopy

export function LandingFooter() {
  return (
    <footer className="border-t border-line-soft bg-surface py-10">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-5 sm:flex-row sm:items-center sm:px-8">
        <div className="flex flex-col gap-2">
          <BrandLogo {...brandAssets.full} alt={appCopy.name} size="sm" className="self-start" />
          <span className="text-sm text-muted">{footer.copyright}</span>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          {footer.pendingLinks.map((label) => (
            <span key={label} title={footer.comingSoonTitle} className="text-sm text-muted">
              {label}
            </span>
          ))}
        </div>
      </div>
    </footer>
  )
}
