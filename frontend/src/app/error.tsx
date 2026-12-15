'use client'

import { BrandLogo } from '@/components/atoms/BrandLogo'
import { Button } from '@/components/atoms/Button'
import { AlertIcon } from '@/components/atoms/icons'
import { ActionLink } from '@/components/atoms/Link'
import {
  StatusActions,
  StatusIcon,
  StatusPanel,
  StatusText,
} from '@/components/molecules/StatusPanel'
import { StatusTitle } from '@/components/molecules/StatusTitle'
import { CardScreen } from '@/components/organisms/CardScreen'
import { appCopy } from '@/lib/app-copy'
import { brandAssets } from '@/lib/brand'
import { routes } from '@/lib/routes'

const { errors } = appCopy

export default function AppError({
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <CardScreen brand={<BrandLogo {...brandAssets.full} alt={appCopy.name} size="md" />}>
      <StatusPanel labelledBy="app-error-title">
        <StatusIcon tone="warning">
          <AlertIcon size={26} />
        </StatusIcon>
        <StatusTitle id="app-error-title">{errors.pageTitle}</StatusTitle>
        <StatusText>{errors.pageText}</StatusText>
        <StatusActions>
          <Button onClick={reset}>{errors.retry}</Button>
          <ActionLink href={routes.home} className="self-center">
            {errors.backHome}
          </ActionLink>
        </StatusActions>
      </StatusPanel>
    </CardScreen>
  )
}
