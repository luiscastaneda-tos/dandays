'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { ButtonLink } from '@/components/atoms/Link'
import { Spinner } from '@/components/atoms/Spinner'
import { InlineAlert } from '@/components/molecules/InlineAlert'
import { callServerAction } from '@/lib/action-result'
import { routes } from '@/lib/routes'
import { refreshMembershipSummaryAction } from '@/features/membership/actions'
import { membershipCopy } from '@/features/membership/copy'
import { useToast } from '@/providers/ToastProvider'

const POLL_INTERVAL_MS = 2000
const POLL_TIMEOUT_MS = 15000

type StripeReturnMode = 'checkout_ready' | 'checkout_canceled' | 'addon_confirm' | null

type StripeReturnBannerProps = {
  mode: StripeReturnMode
  initialPlanKey: string
  initialExtraBytes: number
}

export function StripeReturnBanner({
  mode,
  initialPlanKey,
  initialExtraBytes,
}: StripeReturnBannerProps) {
  const router = useRouter()
  const toast = useToast()
  const copy = membershipCopy.stripeReturn
  const [pollState, setPollState] = useState<'polling' | 'timeout' | 'done'>('polling')

  useEffect(() => {
    if (mode !== 'checkout_ready' && mode !== 'addon_confirm') {
      return
    }
    let active = true
    const startedAt = Date.now()

    async function checkOnce() {
      const result = await callServerAction(
        () => refreshMembershipSummaryAction(),
        membershipCopy.common.errorDescription,
      )
      if (!active) {
        return
      }
      if (result.ok) {
        const planChanged =
          mode === 'checkout_ready' &&
          result.data.plan.key !== 'free' &&
          (result.data.plan.key !== initialPlanKey || initialPlanKey !== 'free')
        const addonChanged =
          mode === 'addon_confirm' && result.data.storage.extraBytes > initialExtraBytes

        if (planChanged || addonChanged) {
          setPollState('done')
          toast.success(
            mode === 'checkout_ready'
              ? copy.readyToast(result.data.plan.name)
              : copy.addonReadyToast,
          )
          router.replace(routes.accountBilling)
          router.refresh()
          return
        }
      }
      if (Date.now() - startedAt >= POLL_TIMEOUT_MS) {
        setPollState('timeout')
      }
    }

    void checkOnce()
    const timer = window.setInterval(() => {
      if (Date.now() - startedAt >= POLL_TIMEOUT_MS) {
        window.clearInterval(timer)
        if (active) {
          setPollState('timeout')
        }
        return
      }
      void checkOnce()
    }, POLL_INTERVAL_MS)

    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [mode, initialPlanKey, initialExtraBytes, router, toast, copy])

  if (mode === null || pollState === 'done') {
    return null
  }

  if (mode === 'checkout_canceled') {
    return (
      <InlineAlert tone="brand">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <strong className="font-semibold">{copy.canceledTitle}</strong>
            <span>{copy.canceledText}</span>
          </div>
          <ButtonLink href={routes.accountPlans} variant="secondary" size="sm">
            {membershipCopy.planCard.viewPlans}
          </ButtonLink>
        </div>
      </InlineAlert>
    )
  }

  if (pollState === 'timeout') {
    return (
      <InlineAlert tone="brand">
        <div className="flex flex-col gap-0.5">
          <strong className="font-semibold">{copy.processingTitle}</strong>
          <span>{copy.processingText}</span>
        </div>
      </InlineAlert>
    )
  }

  return (
    <div
      role="status"
      className="flex items-center gap-3 rounded-card border border-primary/25 bg-primary-soft/50 px-5 py-4 text-sm text-ink"
    >
      <Spinner size={18} />
      <div className="flex flex-col gap-0.5">
        <strong className="font-semibold">{copy.confirmingTitle}</strong>
        <span className="text-xs text-ink-soft">{copy.confirmingText}</span>
      </div>
    </div>
  )
}
