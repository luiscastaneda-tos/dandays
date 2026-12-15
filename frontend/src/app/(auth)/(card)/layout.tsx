import type { ReactNode } from 'react'
import { BrandLogo } from '@/components/atoms/BrandLogo'
import { CardScreen } from '@/components/organisms/CardScreen'
import { appCopy } from '@/lib/app-copy'
import { brandAssets } from '@/lib/brand'

export default function CardAuthLayout({ children }: { children: ReactNode }) {
  return (
    <CardScreen brand={<BrandLogo {...brandAssets.full} alt={appCopy.name} size="md" />}>
      {children}
    </CardScreen>
  )
}
