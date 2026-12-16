'use client'

import { useCallback, useEffect, useReducer } from 'react'
import { Button } from '@/components/atoms/Button'
import { ExternalLinkIcon } from '@/components/atoms/icons'
import { Radio } from '@/components/atoms/Radio'
import { InlineAlert } from '@/components/molecules/InlineAlert'
import { Modal } from '@/components/molecules/Modal'
import { callServerAction } from '@/lib/action-result'
import { formatMoney } from '@/lib/format-money'
import { applyAddonAction, previewAddonAction } from '@/features/membership/actions'
import { membershipCopy } from '@/features/membership/copy'
import {
  addStorageModalReducer,
  createInitialAddStorageState,
} from '@/features/membership/hooks/addStorageModal.reducer'
import type {
  BillingPortalFlow,
  CatalogAddonItem,
  MembershipSummaryData,
} from '@/features/membership/types'
import { useToast } from '@/providers/ToastProvider'

type AddStorageModalProps = {
  open: boolean
  membership: MembershipSummaryData
  catalogAddons: readonly CatalogAddonItem[]
  onClose: () => void
  onAdded: () => void
  onOpenPortal: (flow?: BillingPortalFlow) => void
}

export function AddStorageModal({
  open,
  membership,
  catalogAddons,
  onClose,
  onAdded,
  onOpenPortal,
}: AddStorageModalProps) {
  const toast = useToast()
  const copy = membershipCopy.addons.addModal
  const common = membershipCopy.common
  const currentInterval = membership.plan.interval ?? 'month'
  const isMultiAccount = membership.seats.max > 1

  const eligibleAddons = catalogAddons.filter((addon) =>
    addon.prices.some((price) => price.interval === currentInterval),
  )
  const defaultAddonId = eligibleAddons[0]?.id ?? null

  const [state, dispatch] = useReducer(
    addStorageModalReducer,
    defaultAddonId,
    createInitialAddStorageState,
  )

  const loadPreview = useCallback(
    async (addonId: string) => {
      dispatch({ type: 'preview_start' })
      const result = await callServerAction(() => previewAddonAction(addonId, 1), copy.previewError)
      if (!result.ok) {
        dispatch({ type: 'preview_error', message: result.error.message })
        return
      }
      dispatch({ type: 'preview_success', preview: result.data })
    },
    [copy.previewError],
  )

  useEffect(() => {
    if (!open) {
      return
    }
    const targetId = state.selectedAddonId ?? defaultAddonId
    if (targetId === null) {
      return
    }
    if (state.selectedAddonId === null) {
      dispatch({ type: 'select_addon', addonId: targetId })
      return
    }
    void loadPreview(targetId)
  }, [open, state.selectedAddonId, defaultAddonId, loadPreview])

  function handleClose() {
    if (state.submitting) {
      return
    }
    dispatch({ type: 'reset', initialAddonId: defaultAddonId })
    onClose()
  }

  async function handleConfirm() {
    if (state.selectedAddonId === null || state.preview === null || state.submitting) {
      return
    }
    const addon = eligibleAddons.find((item) => item.id === state.selectedAddonId)
    if (addon === undefined) {
      return
    }
    dispatch({ type: 'submit_start' })
    const result = await callServerAction(
      () => applyAddonAction(addon.id, 1, state.preview?.prorationDate ?? 0),
      membershipCopy.errors.unexpected,
    )
    if (!result.ok) {
      if ('paymentFailed' in result && result.paymentFailed === true) {
        dispatch({ type: 'submit_payment_failed', message: result.error.message })
      } else {
        dispatch({ type: 'submit_error', message: result.error.message })
      }
      return
    }
    if (result.data.status === 'requires_action') {
      dispatch({ type: 'submit_requires_action', url: result.data.url })
      return
    }
    dispatch({ type: 'submit_done' })
    toast.success(
      isMultiAccount
        ? membershipCopy.toasts.addonAddedShared(addon.name)
        : membershipCopy.toasts.addonAddedSingle(addon.name),
    )
    onAdded()
    dispatch({ type: 'reset', initialAddonId: defaultAddonId })
    onClose()
  }

  const selectedAddon =
    eligibleAddons.find((item) => item.id === state.selectedAddonId) ?? eligibleAddons[0] ?? null
  const paymentMethod = membership.billing?.paymentMethod ?? null

  return (
    <Modal
      open={open}
      title={copy.title}
      closeLabel={common.close}
      onClose={handleClose}
      busy={state.submitting}
      size="md"
    >
      <div className="flex flex-col gap-4">
        <p className="m-0 text-sm text-muted">{copy.subtitle}</p>

        {eligibleAddons.length === 0 ? (
          <p className="m-0 rounded-2xl bg-canvas px-4 py-4 text-sm text-muted">
            {copy.noAddonsAvailable}
          </p>
        ) : (
          <>
            <div role="radiogroup" aria-label={copy.title} className="flex flex-col gap-2">
              {eligibleAddons.map((addon) => {
                const currentPrice =
                  addon.prices.find((price) => price.interval === currentInterval) ?? null
                const selected = state.selectedAddonId === addon.id
                return (
                  <label
                    key={addon.id}
                    className={`flex cursor-pointer items-center justify-between gap-3 rounded-2xl border p-3.5 transition-colors ${
                      selected
                        ? 'border-primary/50 bg-primary-soft/45'
                        : 'border-line-soft bg-surface hover:bg-surface-hover'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <Radio
                        name="membership-addon-option"
                        value={addon.id}
                        checked={selected}
                        disabled={state.submitting}
                        onChange={() => dispatch({ type: 'select_addon', addonId: addon.id })}
                      />
                      <span className="text-sm font-semibold text-ink">{addon.name}</span>
                    </div>
                    {currentPrice !== null ? (
                      <span className="text-sm font-semibold text-ink">
                        {formatMoney(currentPrice.amountCents, currentPrice.currency)}
                        <span className="text-xs font-normal text-muted">
                          {currentInterval === 'year'
                            ? membershipCopy.plans.perYear
                            : membershipCopy.plans.perMonth}
                        </span>
                      </span>
                    ) : null}
                  </label>
                )
              })}
            </div>

            {selectedAddon !== null ? (
              <p className="m-0 text-sm text-ink-soft">
                {isMultiAccount
                  ? copy.spaceChangeShared(
                      membership.storage.limitBytes,
                      membership.storage.limitBytes + selectedAddon.value,
                    )
                  : copy.spaceChangeSingle(
                      membership.storage.limitBytes,
                      membership.storage.limitBytes + selectedAddon.value,
                    )}
              </p>
            ) : null}

            <div aria-live="polite" className="rounded-2xl bg-canvas p-4">
              {state.previewLoading ? (
                <p role="status" className="m-0 text-sm text-muted">
                  {copy.previewLoading}
                </p>
              ) : state.previewError !== null ? (
                <div className="flex flex-col gap-2">
                  <InlineAlert tone="danger">{state.previewError}</InlineAlert>
                  {selectedAddon !== null ? (
                    <div>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => void loadPreview(selectedAddon.id)}
                      >
                        {common.retry}
                      </Button>
                    </div>
                  ) : null}
                </div>
              ) : state.preview !== null ? (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="font-medium text-ink">{copy.dueTodayLabel}</span>
                    <strong className="font-semibold text-ink">
                      {formatMoney(state.preview.dueTodayCents, state.preview.currency)}
                    </strong>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs text-muted">
                    <span>
                      {state.preview.nextChargeAt !== null
                        ? copy.nextChargeLabel(state.preview.nextChargeAt)
                        : copy.nextChargeFallback}
                    </span>
                    <span className="font-semibold text-ink-soft">
                      {formatMoney(state.preview.nextTotalCents, state.preview.currency)}{' '}
                      {currentInterval === 'year'
                        ? membershipCopy.billing.perYearSuffix
                        : membershipCopy.billing.perMonthSuffix}
                    </span>
                  </div>
                </div>
              ) : null}
            </div>

            {state.requiresActionUrl !== null ? (
              <InlineAlert tone="brand">
                <div className="flex flex-col gap-2">
                  <strong className="font-semibold">{copy.requiresActionTitle}</strong>
                  <span>{copy.requiresActionText}</span>
                  <div>
                    <Button
                      size="sm"
                      onClick={() => {
                        if (state.requiresActionUrl !== null) {
                          window.location.assign(state.requiresActionUrl)
                        }
                      }}
                    >
                      <span>{copy.confirmPayment}</span>
                      <ExternalLinkIcon size={13} />
                    </Button>
                  </div>
                </div>
              </InlineAlert>
            ) : null}

            {state.paymentFailed ? (
              <InlineAlert tone="danger">
                <div className="flex flex-col gap-2">
                  <strong className="font-semibold">{copy.paymentFailedTitle}</strong>
                  <span>{copy.paymentFailedText}</span>
                  <div>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => onOpenPortal('payment_method')}
                    >
                      {membershipCopy.receivedInvitation.manageBilling}
                      <ExternalLinkIcon size={13} />
                    </Button>
                  </div>
                </div>
              </InlineAlert>
            ) : state.submitError !== null ? (
              <InlineAlert tone="danger">{state.submitError}</InlineAlert>
            ) : null}

            <p className="m-0 text-xs text-muted">
              {paymentMethod !== null
                ? copy.cardNote(
                    paymentMethod.brand.charAt(0).toUpperCase() + paymentMethod.brand.slice(1),
                    paymentMethod.last4,
                  )
                : copy.cardNoteGeneric}
            </p>
          </>
        )}

        <div className="flex flex-wrap justify-end gap-2 pt-1">
          <Button variant="secondary" size="sm" disabled={state.submitting} onClick={handleClose}>
            {common.cancel}
          </Button>
          {eligibleAddons.length > 0 && state.requiresActionUrl === null ? (
            <Button
              size="sm"
              loading={state.submitting}
              disabled={state.preview === null || state.previewLoading || state.submitting}
              onClick={() => void handleConfirm()}
            >
              {state.submitting
                ? copy.payingLabel
                : state.preview !== null
                  ? copy.payAndAdd(formatMoney(state.preview.dueTodayCents, state.preview.currency))
                  : membershipCopy.addons.addButton}
            </Button>
          ) : null}
        </div>
      </div>
    </Modal>
  )
}
