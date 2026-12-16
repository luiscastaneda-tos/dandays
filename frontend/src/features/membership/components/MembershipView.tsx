'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Button } from '@/components/atoms/Button'
import { CheckIcon, ChevronLeftIcon, ExternalLinkIcon } from '@/components/atoms/icons'
import { ButtonLink, TextLink } from '@/components/atoms/Link'
import { Modal } from '@/components/molecules/Modal'
import { callServerAction } from '@/lib/action-result'
import { formatStorageGb } from '@/lib/format-bytes'
import { routes } from '@/lib/routes'
import {
  acceptFamilyInvitationAction,
  cancelFamilyInvitationAction,
  createPortalAction,
  declineFamilyInvitationAction,
  keepAddonAction,
  leaveFamilyPlanAction,
  removeAddonAction,
  removeFamilyMemberAction,
} from '@/features/membership/actions'
import { AddStorageModal } from '@/features/membership/components/AddStorageModal'
import { BillingCard } from '@/features/membership/components/BillingCard'
import { FamilyCard } from '@/features/membership/components/FamilyCard'
import { InviteFamilyModal } from '@/features/membership/components/InviteFamilyModal'
import { InvoicesCard } from '@/features/membership/components/InvoicesCard'
import { ReceivedInvitationBanner } from '@/features/membership/components/ReceivedInvitationBanner'
import { StorageCard } from '@/features/membership/components/StorageCard'
import { StripeReturnBanner } from '@/features/membership/components/StripeReturnBanner'
import { membershipCopy } from '@/features/membership/copy'
import type {
  BillingInvoiceItem,
  BillingPortalFlow,
  CatalogAddonItem,
  MembershipAddonData,
  MembershipMemberData,
  MembershipSummaryData,
  ReceivedFamilyInvitationItem,
  SentFamilyInvitationItem,
} from '@/features/membership/types'
import { useToast } from '@/providers/ToastProvider'

const ONE_GIGABYTE = 1024 * 1024 * 1024

type MembershipDialog =
  | null
  | { type: 'invite' }
  | { type: 'remove'; member: MembershipMemberData }
  | { type: 'leave' }
  | { type: 'add_storage' }
  | { type: 'remove_addon'; addon: MembershipAddonData }

export type StripeReturnMode = 'checkout_ready' | 'checkout_canceled' | 'addon_confirm' | null

type MembershipViewProps = {
  initialMembership: MembershipSummaryData
  catalogAddons?: readonly CatalogAddonItem[]
  invoices?: readonly BillingInvoiceItem[]
  stripeReturnMode?: StripeReturnMode
}

export function MembershipView({
  initialMembership,
  catalogAddons = [],
  invoices = [],
  stripeReturnMode = null,
}: MembershipViewProps) {
  const router = useRouter()
  const toast = useToast()
  const [dialog, setDialog] = useState<MembershipDialog>(null)
  const [busyKey, setBusyKey] = useState<string | null>(null)

  const membership = initialMembership
  const isOwner = membership.role === 'owner'
  const isFree = membership.plan.key === 'free'
  const isMultiAccount = membership.seats.max > 1
  const totalOccupiedSeats = membership.seats.used + membership.seats.pending
  const isSeatsFull = totalOccupiedSeats >= membership.seats.max
  const myUsage =
    membership.storage.byMember.find((entry) => entry.isMe)?.usedBytes ??
    membership.storage.usedBytes
  const canManageStripeAddons =
    membership.canAddStorage && membership.billingEnabled && membership.billing !== null
  const canOpenPortal = isOwner && membership.billingEnabled && membership.billing !== null

  const planLimitLine = isFree
    ? membershipCopy.planCard.freeLimits(formatStorageGb(membership.storage.planBytes))
    : isMultiAccount
      ? membershipCopy.planCard.familyLimits(
          formatStorageGb(membership.storage.planBytes),
          membership.seats.max,
        )
      : membershipCopy.planCard.personalLimits(formatStorageGb(membership.storage.planBytes))

  const statusPillLabel = membership.plan.cancelAtPeriodEnd
    ? membershipCopy.planCard.statusCanceled
    : membership.plan.status === 'past_due'
      ? membershipCopy.planCard.statusPastDue
      : membershipCopy.planCard.statusActive

  const dateLine = isFree
    ? membershipCopy.planCard.freeNoCost
    : membership.plan.currentPeriodEnd === null
      ? membershipCopy.planCard.noExpiry
      : membership.plan.cancelAtPeriodEnd
        ? membershipCopy.planCard.endsOn(membership.plan.currentPeriodEnd)
        : membershipCopy.planCard.renewsOn(membership.plan.currentPeriodEnd)

  async function handleOpenPortal(flow?: BillingPortalFlow) {
    const key = `portal:${flow ?? 'default'}`
    setBusyKey(key)
    const result = await callServerAction(
      () => createPortalAction(flow),
      membershipCopy.errors.unexpected,
    )
    setBusyKey(null)
    if (!result.ok) {
      toast.error(result.error.message)
      return
    }
    window.location.assign(result.data.url)
  }

  async function handleCancelInvitation(invitation: SentFamilyInvitationItem) {
    setBusyKey(`cancel:${invitation.id}`)
    const result = await callServerAction(
      () => cancelFamilyInvitationAction(invitation.id),
      membershipCopy.errors.unexpected,
    )
    setBusyKey(null)
    if (!result.ok) {
      toast.error(result.error.message)
      return
    }
    toast.success(membershipCopy.toasts.canceled)
    router.refresh()
  }

  async function handleAcceptInvitation(invitation: ReceivedFamilyInvitationItem) {
    setBusyKey(`accept:${invitation.id}`)
    const result = await callServerAction(
      () => acceptFamilyInvitationAction(invitation.id),
      membershipCopy.errors.unexpected,
    )
    setBusyKey(null)
    if (!result.ok) {
      toast.error(result.error.message)
      return
    }
    toast.success(membershipCopy.toasts.accepted(invitation.from.displayName))
    router.refresh()
  }

  async function handleDeclineInvitation(invitation: ReceivedFamilyInvitationItem) {
    setBusyKey(`decline:${invitation.id}`)
    const result = await callServerAction(
      () => declineFamilyInvitationAction(invitation.id),
      membershipCopy.errors.unexpected,
    )
    setBusyKey(null)
    if (!result.ok) {
      toast.error(result.error.message)
      return
    }
    toast.success(membershipCopy.toasts.declined)
    router.refresh()
  }

  async function handleConfirmRemove(member: MembershipMemberData) {
    setBusyKey(`remove:${member.userId}`)
    const result = await callServerAction(
      () => removeFamilyMemberAction(member.userId),
      membershipCopy.errors.unexpected,
    )
    setBusyKey(null)
    if (!result.ok) {
      toast.error(result.error.message)
      return
    }
    setDialog(null)
    toast.success(membershipCopy.toasts.removed(member.displayName))
    router.refresh()
  }

  async function handleConfirmLeave() {
    setBusyKey('leave')
    const result = await callServerAction(
      () => leaveFamilyPlanAction(),
      membershipCopy.errors.unexpected,
    )
    setBusyKey(null)
    if (!result.ok) {
      toast.error(result.error.message)
      return
    }
    setDialog(null)
    toast.success(membershipCopy.toasts.left)
    router.refresh()
  }

  async function handleConfirmRemoveAddon(addon: MembershipAddonData) {
    setBusyKey(`remove-addon:${addon.id}`)
    const result = await callServerAction(
      () => removeAddonAction(addon.id),
      membershipCopy.errors.unexpected,
    )
    setBusyKey(null)
    if (!result.ok) {
      toast.error(result.error.message)
      return
    }
    setDialog(null)
    toast.success(membershipCopy.toasts.addonRemovalScheduled)
    router.refresh()
  }

  async function handleKeepAddon(addon: MembershipAddonData) {
    setBusyKey(`keep-addon:${addon.id}`)
    const result = await callServerAction(
      () => keepAddonAction(addon.id),
      membershipCopy.errors.unexpected,
    )
    setBusyKey(null)
    if (!result.ok) {
      toast.error(result.error.message)
      return
    }
    toast.success(membershipCopy.toasts.addonKept)
    router.refresh()
  }

  const removeMemberUsage =
    dialog?.type === 'remove'
      ? (membership.storage.byMember.find((entry) => entry.userId === dialog.member.userId)
          ?.usedBytes ?? 0)
      : 0

  const nextLimitAfterAddonRemoval =
    dialog?.type === 'remove_addon'
      ? Math.max(0, membership.storage.limitBytes - dialog.addon.bytes * dialog.addon.quantity)
      : membership.storage.limitBytes

  return (
    <div className="flex flex-1 flex-col gap-5 pb-10">
      <div className="flex items-center gap-2 md:hidden">
        <TextLink
          href={routes.accountProfile}
          className="inline-flex items-center gap-1.5 text-[15px] font-medium text-ink no-underline"
        >
          <ChevronLeftIcon size={18} />
          {membershipCopy.header.backToProfile}
        </TextLink>
      </div>

      <header className="hidden flex-col gap-1 md:flex">
        <h1 className="m-0 font-serif text-[32px] leading-tight font-medium tracking-[-0.02em] text-ink">
          {membershipCopy.header.title}
        </h1>
        <p className="m-0 text-[15px] text-muted">{membershipCopy.header.subtitle}</p>
      </header>

      <StripeReturnBanner
        mode={stripeReturnMode}
        initialPlanKey={membership.plan.key}
        initialExtraBytes={membership.storage.extraBytes}
      />

      <ReceivedInvitationBanner
        invitations={membership.receivedInvitations}
        busyKey={busyKey}
        canOpenPortal={canOpenPortal}
        onAccept={(inv) => void handleAcceptInvitation(inv)}
        onDecline={(inv) => void handleDeclineInvitation(inv)}
        onOpenPortal={(flow) => void handleOpenPortal(flow)}
      />

      <div className="grid max-w-[1060px] grid-cols-1 items-start gap-5 lg:grid-cols-[1.55fr_1fr]">
        <div className="flex flex-col gap-5">
          <section
            aria-labelledby="membership-plan-heading"
            className="flex flex-col gap-4 rounded-card bg-primary p-6 text-on-primary shadow-memo"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold tracking-[0.08em] text-on-primary/80">
                {membershipCopy.planCard.eyebrow}
              </span>
              <span className="inline-flex rounded-full bg-on-primary/15 px-3 py-1 text-xs font-medium text-on-primary">
                {statusPillLabel}
              </span>
            </div>

            <div className="flex flex-col gap-1">
              <h2
                id="membership-plan-heading"
                className="m-0 font-serif text-[32px] leading-tight font-medium tracking-[-0.02em] text-on-primary"
              >
                {membership.plan.name}
              </h2>
              <p className="m-0 text-sm text-on-primary/90">{planLimitLine}</p>
              <p className="m-0 text-xs text-on-primary/75">
                {isOwner
                  ? dateLine
                  : membershipCopy.planCard.managedByOwner(membership.owner.displayName)}
              </p>
              {isOwner ? null : (
                <p className="m-0 pt-1 text-xs text-on-primary/85">
                  {membershipCopy.planCard.memberUsageSummary(
                    myUsage,
                    membership.storage.limitBytes,
                  )}
                </p>
              )}
            </div>

            <div className="flex flex-wrap gap-2.5 pt-1">
              {isOwner ? (
                membership.plan.cancelAtPeriodEnd && canOpenPortal ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    loading={busyKey === 'portal:default'}
                    disabled={busyKey !== null}
                    onClick={() => void handleOpenPortal()}
                    className="w-full border-transparent bg-surface text-primary hover:bg-surface-hover sm:w-auto"
                  >
                    <span>{membershipCopy.planCard.reactivatePlan}</span>
                    <ExternalLinkIcon size={14} />
                  </Button>
                ) : (
                  <ButtonLink
                    href={routes.accountPlans}
                    variant="secondary"
                    size="sm"
                    className="w-full border-transparent bg-surface text-primary hover:bg-surface-hover sm:w-auto"
                  >
                    {isFree
                      ? membershipCopy.planCard.viewPlans
                      : membershipCopy.planCard.changePlan}
                  </ButtonLink>
                )
              ) : (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setDialog({ type: 'leave' })}
                  className="w-full border-transparent bg-surface text-danger hover:bg-danger-soft sm:w-auto"
                >
                  {membershipCopy.planCard.leavePlan}
                </Button>
              )}
            </div>
          </section>

          <StorageCard membership={membership} />

          {isMultiAccount ? (
            <FamilyCard
              membership={membership}
              busyKey={busyKey}
              onOpenInvite={() => setDialog({ type: 'invite' })}
              onRequestRemoveMember={(member) => setDialog({ type: 'remove', member })}
              onCancelInvitation={(inv) => void handleCancelInvitation(inv)}
            />
          ) : null}
        </div>

        <div className="flex flex-col gap-5">
          {isOwner ? (
            <BillingCard
              membership={membership}
              busyKey={busyKey}
              onOpenPortal={(flow) => void handleOpenPortal(flow)}
            />
          ) : null}

          {isFree ? (
            <section
              aria-labelledby="membership-upsell-heading"
              className="flex flex-col gap-3 rounded-card bg-primary-soft/60 p-5 sm:p-6"
            >
              <h2
                id="membership-upsell-heading"
                className="m-0 font-serif text-xl leading-snug font-medium text-ink"
              >
                {membershipCopy.addons.freeUpsellTitle}
              </h2>
              <p className="m-0 text-sm leading-relaxed text-ink-soft">
                {membershipCopy.addons.freeUpsellText}
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <ButtonLink href={routes.accountPlans} size="sm">
                  {membershipCopy.planCard.viewPlans}
                </ButtonLink>
              </div>
            </section>
          ) : (
            <section
              aria-labelledby="membership-addons-heading"
              className="flex flex-col gap-4 rounded-card border border-line-soft bg-surface p-5 sm:p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex flex-col gap-0.5">
                  <h2
                    id="membership-addons-heading"
                    className="m-0 text-base font-semibold text-ink"
                  >
                    {membershipCopy.addons.title}
                  </h2>
                  <p className="m-0 text-[13px] text-muted">{membershipCopy.addons.subtitle}</p>
                </div>
                {membership.canAddStorage ? (
                  canManageStripeAddons ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={busyKey !== null}
                      onClick={() => setDialog({ type: 'add_storage' })}
                    >
                      {membershipCopy.addons.addButton}
                    </Button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <Button variant="secondary" size="sm" disabled>
                        {membershipCopy.addons.addButton}
                      </Button>
                      <span className="inline-flex rounded-full bg-surface-hover px-2.5 py-0.5 text-xs font-medium text-muted">
                        {membershipCopy.common.comingSoon}
                      </span>
                    </div>
                  )
                ) : null}
              </div>

              {membership.addons.length === 0 ? (
                <p className="m-0 rounded-2xl bg-canvas px-4 py-3 text-sm text-muted">
                  {membershipCopy.addons.empty}
                </p>
              ) : (
                <ul className="m-0 flex list-none flex-col divide-y divide-line-soft p-0">
                  {membership.addons.map((addon) => (
                    <li
                      key={addon.id}
                      className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                    >
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-ink">
                            {membershipCopy.addons.rowName(addon.name, addon.quantity)}
                          </span>
                          {addon.cancelAtPeriodEnd ? (
                            <span className="inline-flex rounded-full bg-warning-soft px-2 py-0.5 text-[11px] font-medium text-warning">
                              {membershipCopy.addons.cancelingBadge}
                            </span>
                          ) : null}
                        </div>
                        <span className="text-xs text-muted">
                          {addon.cancelAtPeriodEnd && membership.plan.currentPeriodEnd !== null
                            ? membershipCopy.addons.rowEndsOn(membership.plan.currentPeriodEnd)
                            : membershipCopy.addons.rowSince(addon.since)}
                        </span>
                      </div>
                      {canManageStripeAddons ? (
                        addon.cancelAtPeriodEnd ? (
                          <Button
                            variant="secondary"
                            size="sm"
                            loading={busyKey === `keep-addon:${addon.id}`}
                            disabled={busyKey !== null}
                            onClick={() => void handleKeepAddon(addon)}
                          >
                            {membershipCopy.addons.keepButton}
                          </Button>
                        ) : (
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={busyKey !== null}
                            onClick={() => setDialog({ type: 'remove_addon', addon })}
                            className="text-danger hover:bg-danger-soft"
                          >
                            {membershipCopy.addons.removeButton}
                          </Button>
                        )
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {isOwner ? (
            <InvoicesCard
              invoices={invoices}
              busyKey={busyKey}
              onOpenPortal={(flow) => void handleOpenPortal(flow)}
            />
          ) : null}

          <section
            aria-labelledby="membership-includes-heading"
            className="flex flex-col gap-4 rounded-card border border-line-soft bg-surface p-5 sm:p-6"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 id="membership-includes-heading" className="m-0 text-base font-semibold text-ink">
                {membershipCopy.includes.title}
              </h2>
              <TextLink href={routes.accountPlans} className="text-xs font-semibold">
                {membershipCopy.includes.compareLink}
              </TextLink>
            </div>
            <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
              {[
                membershipCopy.includes.storageLine(
                  membership.storage.planBytes,
                  membership.storage.extraBytes,
                  isMultiAccount,
                ),
                membershipCopy.includes.accountsLine(membership.seats.max),
                membershipCopy.includes.privateMemories,
              ].map((line) => (
                <li key={line} className="flex items-start gap-2.5 text-sm text-ink-soft">
                  <span aria-hidden="true" className="mt-0.5 flex-none text-primary">
                    <CheckIcon size={15} />
                  </span>
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      <InviteFamilyModal
        open={dialog?.type === 'invite'}
        isFull={isSeatsFull}
        limitBytes={membership.storage.limitBytes}
        maxAccounts={membership.seats.max}
        onClose={() => setDialog(null)}
        onInvited={() => router.refresh()}
      />

      <AddStorageModal
        open={dialog?.type === 'add_storage'}
        membership={membership}
        catalogAddons={catalogAddons}
        onClose={() => setDialog(null)}
        onAdded={() => router.refresh()}
        onOpenPortal={(flow) => void handleOpenPortal(flow)}
      />

      <Modal
        open={dialog?.type === 'remove'}
        title={
          dialog?.type === 'remove'
            ? membershipCopy.family.removeDialog.title(dialog.member.displayName)
            : ''
        }
        closeLabel={membershipCopy.common.close}
        onClose={() => setDialog(null)}
        busy={busyKey !== null}
        size="sm"
      >
        {dialog?.type === 'remove' ? (
          <div className="flex flex-col gap-4">
            <ul className="m-0 flex list-disc flex-col gap-1.5 pl-5 text-sm text-ink-soft">
              <li>{membershipCopy.family.removeDialog.keepsAccount}</li>
              <li>{membershipCopy.family.removeDialog.movesToFree}</li>
              {removeMemberUsage > ONE_GIGABYTE ? (
                <li className="font-medium text-warning">
                  {membershipCopy.family.removeDialog.overFreeWarning(removeMemberUsage)}
                </li>
              ) : null}
            </ul>
            <p className="m-0 text-xs text-muted">{membershipCopy.family.removeDialog.note}</p>
            <div className="flex flex-wrap justify-end gap-2 pt-1">
              <Button
                variant="secondary"
                size="sm"
                disabled={busyKey !== null}
                onClick={() => setDialog(null)}
              >
                {membershipCopy.common.betterNot}
              </Button>
              <Button
                variant="danger"
                size="sm"
                loading={busyKey === `remove:${dialog.member.userId}`}
                disabled={busyKey !== null}
                onClick={() => void handleConfirmRemove(dialog.member)}
              >
                {membershipCopy.family.removeDialog.confirm}
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>

      <Modal
        open={dialog?.type === 'leave'}
        title={membershipCopy.family.leaveDialog.title(membership.owner.displayName)}
        closeLabel={membershipCopy.common.close}
        onClose={() => setDialog(null)}
        busy={busyKey === 'leave'}
        size="sm"
      >
        <div className="flex flex-col gap-4">
          <ul className="m-0 flex list-disc flex-col gap-1.5 pl-5 text-sm text-ink-soft">
            <li>{membershipCopy.family.leaveDialog.keepsAccount}</li>
            <li>{membershipCopy.family.leaveDialog.movesToFree}</li>
            {myUsage > ONE_GIGABYTE ? (
              <li className="font-medium text-warning">
                {membershipCopy.family.leaveDialog.overFreeWarning(myUsage)}
              </li>
            ) : null}
          </ul>
          <p className="m-0 text-xs text-muted">{membershipCopy.family.leaveDialog.note}</p>
          <div className="flex flex-wrap justify-end gap-2 pt-1">
            <Button
              variant="secondary"
              size="sm"
              disabled={busyKey === 'leave'}
              onClick={() => setDialog(null)}
            >
              {membershipCopy.common.betterNot}
            </Button>
            <Button
              variant="danger"
              size="sm"
              loading={busyKey === 'leave'}
              disabled={busyKey !== null}
              onClick={() => void handleConfirmLeave()}
            >
              {membershipCopy.family.leaveDialog.confirm}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={dialog?.type === 'remove_addon'}
        title={
          dialog?.type === 'remove_addon'
            ? membershipCopy.addons.removeDialog.title(dialog.addon.name)
            : ''
        }
        closeLabel={membershipCopy.common.close}
        onClose={() => setDialog(null)}
        busy={busyKey !== null}
        size="sm"
      >
        {dialog?.type === 'remove_addon' ? (
          <div className="flex flex-col gap-4">
            <ul className="m-0 flex list-disc flex-col gap-1.5 pl-5 text-sm text-ink-soft">
              <li>
                {membership.plan.currentPeriodEnd !== null
                  ? membershipCopy.addons.removeDialog.keepsUntil(membership.plan.currentPeriodEnd)
                  : membershipCopy.addons.removeDialog.keepsUntilFallback}
              </li>
              <li>{membershipCopy.addons.removeDialog.afterTotal(nextLimitAfterAddonRemoval)}</li>
              {membership.storage.usedBytes > nextLimitAfterAddonRemoval ? (
                <li className="font-medium text-warning">
                  {membershipCopy.addons.removeDialog.overLimitWarning(
                    membership.storage.usedBytes,
                  )}
                </li>
              ) : null}
            </ul>
            <div className="flex flex-wrap justify-end gap-2 pt-1">
              <Button
                variant="secondary"
                size="sm"
                disabled={busyKey !== null}
                onClick={() => setDialog(null)}
              >
                {membershipCopy.common.betterNot}
              </Button>
              <Button
                variant="danger"
                size="sm"
                loading={busyKey === `remove-addon:${dialog.addon.id}`}
                disabled={busyKey !== null}
                onClick={() => void handleConfirmRemoveAddon(dialog.addon)}
              >
                {membershipCopy.addons.removeDialog.confirm}
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  )
}
