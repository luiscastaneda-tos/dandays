import type { ComponentProps } from 'react'
import { AppleLogo, GoogleLogo } from '@/components/atoms/icons'
import { UnstyledButton } from '@/components/atoms/UnstyledButton'
import { authCopy } from '@/features/auth/copy'

const { providers } = authCopy
const hintId = 'oauth-coming-soon'

const unavailableProviderStyles =
  'inline-flex min-h-[52px] flex-1 cursor-not-allowed items-center justify-center gap-2.5 rounded-field border border-line-soft bg-canvas px-4 text-[15px] font-semibold text-muted opacity-70 lg:basis-[140px]'

type UnavailableProviderButtonProps = Omit<
  ComponentProps<'button'>,
  'type' | 'onClick' | 'disabled' | 'aria-disabled' | 'className'
>

function UnavailableProviderButton(props: UnavailableProviderButtonProps) {
  return <UnstyledButton aria-disabled="true" className={unavailableProviderStyles} {...props} />
}

export function OAuthButtons() {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex gap-2.5 lg:flex-wrap lg:gap-3">
        <UnavailableProviderButton
          aria-label={`${providers.continueWith} ${providers.google}`}
          aria-describedby={hintId}
        >
          <GoogleLogo className="grayscale" />
          {providers.google}
        </UnavailableProviderButton>
        <UnavailableProviderButton
          aria-label={`${providers.continueWith} ${providers.apple}`}
          aria-describedby={hintId}
        >
          <AppleLogo />
          {providers.apple}
        </UnavailableProviderButton>
      </div>
      <p id={hintId} className="m-0 text-center text-xs text-muted">
        {providers.comingSoon}
      </p>
    </div>
  )
}
