import { BrandLogo } from '@/components/atoms/BrandLogo'
import { ButtonLink } from '@/components/atoms/Link'
import { appCopy } from '@/lib/app-copy'
import { brandAssets } from '@/lib/brand'
import { routes } from '@/lib/routes'
import { publicMemoryCopy } from '@/features/public-memory/copy'

export function PublicMemoryHeader() {
  return (
    <header className="border-b border-line-soft bg-surface">
      <div className="mx-auto flex h-16 max-w-[1040px] items-center justify-between gap-4 px-5 sm:px-8">
        <BrandLogo {...brandAssets.full} alt={appCopy.name} size="sm" />
        <ButtonLink href={routes.login} variant="secondary" size="sm">
          {publicMemoryCopy.header.login}
        </ButtonLink>
      </div>
    </header>
  )
}
