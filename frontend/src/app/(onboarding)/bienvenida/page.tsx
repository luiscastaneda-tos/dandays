import type { Metadata } from 'next'
import { Suspense } from 'react'
import { BrandLogo } from '@/components/atoms/BrandLogo'
import { Spinner } from '@/components/atoms/Spinner'
import { CardWithAsideScreen } from '@/components/organisms/CardWithAsideScreen'
import { appCopy } from '@/lib/app-copy'
import { brandAssets } from '@/lib/brand'
import { OnboardingView } from '@/features/profile/components/OnboardingView'
import { ProfilePreviewAside } from '@/features/profile/components/ProfilePreviewAside'
import { profileCopy } from '@/features/profile/copy'

export const metadata: Metadata = {
  title: profileCopy.onboarding.metaTitle,
}

const PREVIEW_TITLE_ID = 'profile-preview-title'

export default function OnboardingPage() {
  return (
    <CardWithAsideScreen
      mobileBrand={<BrandLogo {...brandAssets.full} alt={appCopy.name} size="md" />}
      asideLabelledBy={PREVIEW_TITLE_ID}
      aside={<ProfilePreviewAside titleId={PREVIEW_TITLE_ID} />}
    >
      <Suspense
        fallback={
          <p role="status" className="m-0 flex items-center gap-2 text-muted">
            <Spinner />
            {profileCopy.onboarding.loading}
          </p>
        }
      >
        <OnboardingView />
      </Suspense>
    </CardWithAsideScreen>
  )
}
