'use client'

import { useReducer, type ReactNode } from 'react'
import {
  BanIcon,
  CheckIcon,
  ChevronLeftIcon,
  CloseIcon,
  LockIcon,
  MailIcon,
  NetworkIcon,
  TagIcon,
  UsersIcon,
} from '@/components/atoms/icons'
import { TextLink } from '@/components/atoms/Link'
import { Radio } from '@/components/atoms/Radio'
import { Spinner } from '@/components/atoms/Spinner'
import { Switch } from '@/components/atoms/Switch'
import { ConfirmDialog } from '@/components/molecules/ConfirmDialog'
import { InlineAlert } from '@/components/molecules/InlineAlert'
import { accountCopy } from '@/features/account/copy'
import { createInitialPrivacyState, privacyReducer } from '@/features/account/hooks/privacy.reducer'
import { updatePrivacyAction } from '@/features/account/privacy-actions'
import type {
  FindableBy,
  LinkRequestsPolicy,
  PrivacyCardKey,
  PrivacySettings,
  PrivacyUpdateBody,
} from '@/features/account/types'
import { callServerAction } from '@/lib/action-result'
import { routes } from '@/lib/routes'
import { useProfile } from '@/providers/ProfileProvider'
import { useToast } from '@/providers/ToastProvider'

const copy = accountCopy.privacy
const common = accountCopy.common

type PrivacyViewProps = {
  initialPrivacy: PrivacySettings
}

function RadioOptionCard({
  name,
  value,
  checked,
  disabled,
  title,
  hint,
  onSelect,
}: {
  name: string
  value: string
  checked: boolean
  disabled: boolean
  title: string
  hint: string
  onSelect: () => void
}) {
  return (
    <label
      className={`flex items-start gap-3 rounded-2xl border p-4 transition-colors ${
        disabled ? 'cursor-not-allowed opacity-70' : 'cursor-pointer'
      } ${
        checked
          ? 'border-primary/45 bg-primary-soft/40'
          : 'border-line-soft bg-surface hover:bg-surface-hover'
      }`}
    >
      <Radio
        name={name}
        value={value}
        checked={checked}
        disabled={disabled}
        onChange={onSelect}
        className="mt-0.5"
      />
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="text-sm font-semibold text-ink">{title}</span>
        <span className="text-[13px] leading-snug text-muted">{hint}</span>
      </span>
    </label>
  )
}

function SavingLine({ visible }: { visible: boolean }) {
  if (!visible) {
    return null
  }
  return (
    <p role="status" className="m-0 flex items-center gap-1.5 text-xs font-medium text-muted">
      <Spinner size={13} />
      {common.saving}
    </p>
  )
}

function AlwaysPrivateCard({ className = '' }: { className?: string }) {
  const icons: readonly ReactNode[] = [
    <LockIcon key="lock" size={16} />,
    <UsersIcon key="users" size={16} />,
    <TagIcon key="tag" size={16} />,
    <MailIcon key="mail" size={16} />,
  ]

  return (
    <aside
      aria-labelledby="always-private-heading"
      className={`flex flex-col gap-4 rounded-card bg-primary-soft/55 p-5 sm:p-6 ${className}`.trim()}
    >
      <h2
        id="always-private-heading"
        className="m-0 font-serif text-[20px] leading-snug font-medium text-ink"
      >
        {copy.alwaysPrivate.title}
      </h2>
      <ul className="m-0 flex list-none flex-col gap-3.5 p-0">
        {copy.alwaysPrivate.items.map((text, index) => (
          <li
            key={text}
            className="flex items-start gap-2.5 text-[13px] leading-relaxed text-ink-soft"
          >
            <span aria-hidden="true" className="mt-0.5 flex-none text-primary">
              {icons[index]}
            </span>
            <span>{text}</span>
          </li>
        ))}
      </ul>
    </aside>
  )
}

export function PrivacyView({ initialPrivacy }: PrivacyViewProps) {
  const [state, dispatch] = useReducer(privacyReducer, initialPrivacy, createInitialPrivacyState)
  const profile = useProfile()
  const toast = useToast()

  const displayName = profile.displayName
  const username = profile.username

  async function saveCard(card: PrivacyCardKey, body: PrivacyUpdateBody) {
    const result = await callServerAction(() => updatePrivacyAction(body), copy.saveError)
    if (result.ok) {
      dispatch({ type: 'save_success', card, server: result.data })
      toast.success(copy.savedToast)
      return
    }
    dispatch({ type: 'save_error', card, message: result.error.message })
  }

  function handleSelectFindable(next: FindableBy) {
    if (state.saving.findableBy || state.displayed.findableBy === next) {
      return
    }
    dispatch({ type: 'start_findable', value: next })
    void saveCard('findableBy', { findableBy: next })
  }

  function handleSelectLinkRequests(next: LinkRequestsPolicy) {
    if (state.saving.linkRequests || state.displayed.linkRequests === next) {
      return
    }
    if (next === 'nobody') {
      dispatch({ type: 'open_pause_confirm' })
      return
    }
    dispatch({ type: 'start_link_requests', value: next })
    void saveCard('linkRequests', { linkRequests: next })
  }

  function handleConfirmPause() {
    if (state.saving.linkRequests) {
      return
    }
    dispatch({ type: 'start_link_requests', value: 'nobody' })
    void saveCard('linkRequests', { linkRequests: 'nobody' })
  }

  function handleToggleShowNetwork(next: boolean) {
    if (state.saving.showNetwork || state.displayed.showNetwork === next) {
      return
    }
    dispatch({ type: 'start_show_network', value: next })
    void saveCard('showNetwork', { showNetwork: next })
  }

  const pendingCount = state.confirmed.pendingIncomingRequests

  return (
    <div className="flex flex-1 flex-col gap-5 pb-10">
      <div className="flex flex-col gap-1 md:hidden">
        <TextLink
          href={routes.accountProfile}
          className="inline-flex items-center gap-1.5 text-[15px] font-medium text-ink no-underline"
        >
          <ChevronLeftIcon size={18} />
          {copy.title}
        </TextLink>
        <p className="m-0 text-xs text-muted">{copy.subtitleMobile}</p>
      </div>

      <header className="hidden flex-col gap-1 md:flex">
        <h1 className="m-0 font-serif text-[32px] leading-tight font-medium tracking-[-0.02em] text-ink">
          {copy.title}
        </h1>
        <p className="m-0 text-[15px] text-muted">{copy.subtitle}</p>
      </header>

      <div className="grid max-w-[1040px] grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex flex-col gap-5">
          <section
            aria-labelledby="privacy-findable-heading"
            className="flex flex-col gap-4 rounded-card border border-line-soft bg-surface p-5 sm:p-6"
          >
            <div className="flex flex-col gap-0.5">
              <h2 id="privacy-findable-heading" className="m-0 text-base font-semibold text-ink">
                {copy.discoverability.title}
              </h2>
              <p className="m-0 text-[13px] text-muted">{copy.discoverability.subtitle}</p>
            </div>

            <div
              role="radiogroup"
              aria-labelledby="privacy-findable-heading"
              className="flex flex-col gap-2.5"
            >
              <RadioOptionCard
                name="findableBy"
                value="name_or_username"
                checked={state.displayed.findableBy === 'name_or_username'}
                disabled={state.saving.findableBy}
                title={copy.discoverability.nameOrUsernameTitle}
                hint={copy.discoverability.nameOrUsernameHint}
                onSelect={() => handleSelectFindable('name_or_username')}
              />
              <RadioOptionCard
                name="findableBy"
                value="username_only"
                checked={state.displayed.findableBy === 'username_only'}
                disabled={state.saving.findableBy}
                title={copy.discoverability.usernameOnlyTitle}
                hint={copy.discoverability.usernameOnlyHint}
                onSelect={() => handleSelectFindable('username_only')}
              />
            </div>

            <div className="flex flex-col gap-1.5 rounded-2xl bg-canvas px-4 py-3.5">
              <span className="text-[11px] font-semibold tracking-[0.06em] text-muted">
                {copy.discoverability.previewHeading}
              </span>
              {state.displayed.findableBy === 'name_or_username' ? (
                <ul className="m-0 flex list-none flex-col gap-1 p-0 text-[13px] text-ink-soft">
                  <li className="flex items-start gap-2">
                    <CheckIcon size={15} className="mt-0.5 flex-none text-success" />
                    <span>{copy.discoverability.previewNameFound(displayName)}</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckIcon size={15} className="mt-0.5 flex-none text-success" />
                    <span>{copy.discoverability.previewUsernameFound(username)}</span>
                  </li>
                </ul>
              ) : (
                <ul className="m-0 flex list-none flex-col gap-1 p-0 text-[13px] text-ink-soft">
                  <li className="flex items-start gap-2">
                    <CloseIcon size={15} className="mt-0.5 flex-none text-danger" />
                    <span>{copy.discoverability.previewNameHidden}</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckIcon size={15} className="mt-0.5 flex-none text-success" />
                    <span>{copy.discoverability.previewUsernameExactOnly(username)}</span>
                  </li>
                </ul>
              )}
            </div>

            <SavingLine visible={state.saving.findableBy} />
            {state.errors.findableBy === null ? null : (
              <InlineAlert tone="danger">{state.errors.findableBy}</InlineAlert>
            )}
          </section>

          <section
            aria-labelledby="privacy-requests-heading"
            className="flex flex-col gap-4 rounded-card border border-line-soft bg-surface p-5 sm:p-6"
          >
            <div className="flex flex-col gap-0.5">
              <h2 id="privacy-requests-heading" className="m-0 text-base font-semibold text-ink">
                {copy.linkRequests.title}
              </h2>
              <p className="m-0 text-[13px] text-muted">{copy.linkRequests.subtitle}</p>
            </div>

            <div
              role="radiogroup"
              aria-labelledby="privacy-requests-heading"
              className="flex flex-col gap-2.5"
            >
              <RadioOptionCard
                name="linkRequests"
                value="anyone"
                checked={state.displayed.linkRequests === 'anyone'}
                disabled={state.saving.linkRequests}
                title={copy.linkRequests.anyoneTitle}
                hint={copy.linkRequests.anyoneHint}
                onSelect={() => handleSelectLinkRequests('anyone')}
              />
              <RadioOptionCard
                name="linkRequests"
                value="nobody"
                checked={state.displayed.linkRequests === 'nobody'}
                disabled={state.saving.linkRequests}
                title={copy.linkRequests.nobodyTitle}
                hint={copy.linkRequests.nobodyHint}
                onSelect={() => handleSelectLinkRequests('nobody')}
              />
            </div>

            <SavingLine visible={state.saving.linkRequests} />
            {state.errors.linkRequests === null ? null : (
              <InlineAlert tone="danger">{state.errors.linkRequests}</InlineAlert>
            )}
          </section>

          <section
            aria-labelledby="privacy-network-heading"
            className="flex flex-col gap-4 rounded-card border border-line-soft bg-surface p-5 sm:p-6"
          >
            <h2 id="privacy-network-heading" className="m-0 text-base font-semibold text-ink">
              {copy.network.title}
            </h2>
            <div className="flex items-start justify-between gap-4">
              <div className="flex min-w-0 items-start gap-3">
                <span
                  aria-hidden="true"
                  className="inline-flex size-9 flex-none items-center justify-center rounded-xl bg-surface-hover text-ink-soft"
                >
                  <NetworkIcon size={17} />
                </span>
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span
                    id="privacy-network-switch-label"
                    className="text-sm font-semibold text-ink"
                  >
                    {copy.network.toggleLabel}
                  </span>
                  <span className="text-[13px] leading-snug text-muted">
                    {state.displayed.showNetwork ? copy.network.hintOn : copy.network.hintOff}
                  </span>
                </div>
              </div>
              <Switch
                id="privacy-show-network-switch"
                aria-labelledby="privacy-network-switch-label"
                checked={state.displayed.showNetwork}
                disabled={state.saving.showNetwork}
                onCheckedChange={handleToggleShowNetwork}
              />
            </div>

            <SavingLine visible={state.saving.showNetwork} />
            {state.errors.showNetwork === null ? null : (
              <InlineAlert tone="danger">{state.errors.showNetwork}</InlineAlert>
            )}
          </section>

          <section
            aria-labelledby="privacy-blocks-heading"
            className="flex flex-col gap-3 rounded-card border border-line-soft bg-surface p-5 sm:p-6"
          >
            <h2 id="privacy-blocks-heading" className="m-0 text-base font-semibold text-ink">
              {copy.blocks.title}
            </h2>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <span
                  aria-hidden="true"
                  className="inline-flex size-9 flex-none items-center justify-center rounded-xl bg-surface-hover text-ink-soft"
                >
                  <BanIcon size={17} />
                </span>
                <div className="flex min-w-0 flex-col">
                  <span className="text-sm font-semibold text-ink">{copy.blocks.rowTitle}</span>
                  <span className="text-[13px] text-muted">{copy.blocks.rowHint}</span>
                </div>
              </div>
              <span className="inline-flex flex-none items-center rounded-full bg-surface-hover px-2.5 py-1 text-xs font-medium text-muted">
                {common.comingSoon}
              </span>
            </div>
          </section>
        </div>

        <AlwaysPrivateCard className="lg:sticky lg:top-6" />
      </div>

      <ConfirmDialog
        open={state.confirmPauseOpen}
        title={copy.linkRequests.confirmTitle}
        description={
          <>
            <p className="m-0">
              {copy.linkRequests.confirmBodyBase}
              {pendingCount > 0 ? ` ${copy.linkRequests.confirmBodyPending(pendingCount)}` : ''}
            </p>
            <p className="m-0">{copy.linkRequests.confirmBodyOwn}</p>
          </>
        }
        confirmLabel={copy.linkRequests.confirmCta}
        confirmVariant="primary"
        cancelLabel={common.cancel}
        closeLabel={common.closeModal}
        pending={state.saving.linkRequests}
        onConfirm={handleConfirmPause}
        onClose={() => dispatch({ type: 'close_pause_confirm' })}
      />
    </div>
  )
}
