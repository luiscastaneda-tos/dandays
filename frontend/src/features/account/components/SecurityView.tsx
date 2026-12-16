'use client'

import { useState, type ReactNode } from 'react'
import { Button } from '@/components/atoms/Button'
import {
  AppleLogo,
  CheckIcon,
  ChevronLeftIcon,
  GoogleLogo,
  KeyIcon,
  LogOutIcon,
  MailIcon,
  MonitorIcon,
  TrashIcon,
} from '@/components/atoms/icons'
import { TextLink } from '@/components/atoms/Link'
import { ConfirmDialog } from '@/components/molecules/ConfirmDialog'
import { InlineAlert } from '@/components/molecules/InlineAlert'
import { ChangePasswordModal } from '@/features/account/components/ChangePasswordModal'
import { accountCopy } from '@/features/account/copy'
import { signOutOtherSessionsAction } from '@/features/account/security-actions'
import { callServerAction } from '@/lib/action-result'
import { routes } from '@/lib/routes'
import { useToast } from '@/providers/ToastProvider'

const copy = accountCopy.security
const common = accountCopy.common

type SecurityViewProps = {
  email: string | null
  emailConfirmed: boolean
  hasEmailProvider: boolean
  hasGoogleProvider: boolean
  hasAppleProvider: boolean
  deviceLabel: string
}

type ActiveDialog = 'none' | 'change_password' | 'sign_out_others'

function StatusPill({ tone, children }: { tone: 'success' | 'neutral'; children: ReactNode }) {
  const styles = tone === 'success' ? 'bg-success-soft text-success' : 'bg-surface-hover text-muted'
  return (
    <span
      className={`inline-flex flex-none items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${styles}`}
    >
      {children}
    </span>
  )
}

function IconBox({
  tone = 'neutral',
  children,
}: {
  tone?: 'neutral' | 'danger'
  children: ReactNode
}) {
  const styles = tone === 'danger' ? 'bg-danger-soft text-danger' : 'bg-surface-hover text-ink-soft'
  return (
    <span
      aria-hidden="true"
      className={`inline-flex size-9 flex-none items-center justify-center rounded-xl ${styles}`}
    >
      {children}
    </span>
  )
}

export function SecurityView({
  email,
  emailConfirmed,
  hasEmailProvider,
  hasGoogleProvider,
  hasAppleProvider,
  deviceLabel,
}: SecurityViewProps) {
  const [activeDialog, setActiveDialog] = useState<ActiveDialog>('none')
  const [closingOthers, setClosingOthers] = useState(false)
  const [sessionsError, setSessionsError] = useState<string | null>(null)
  const toast = useToast()

  const displayEmail = email ?? copy.email.fallbackEmail

  async function handleConfirmSignOutOthers() {
    setClosingOthers(true)
    setSessionsError(null)
    const result = await callServerAction(() => signOutOtherSessionsAction())
    setClosingOthers(false)
    if (result.ok) {
      setActiveDialog('none')
      toast.success(copy.sessions.closedToast)
      return
    }
    setActiveDialog('none')
    setSessionsError(result.error.message)
  }

  return (
    <div className="flex flex-1 flex-col gap-5 pb-10">
      <div className="flex items-center gap-2 md:hidden">
        <TextLink
          href={routes.accountProfile}
          className="inline-flex items-center gap-1.5 text-[15px] font-medium text-ink no-underline"
        >
          <ChevronLeftIcon size={18} />
          {copy.title}
        </TextLink>
      </div>

      <header className="hidden flex-col gap-1 md:flex">
        <h1 className="m-0 font-serif text-[32px] leading-tight font-medium tracking-[-0.02em] text-ink">
          {copy.title}
        </h1>
        <p className="m-0 text-[15px] text-muted">{copy.subtitle}</p>
      </header>

      <div className="flex max-w-[680px] flex-col gap-5">
        <section
          aria-labelledby="security-email-heading"
          className="flex flex-col gap-4 rounded-card border border-line-soft bg-surface p-5 sm:p-6"
        >
          <div className="flex flex-col gap-0.5">
            <h2 id="security-email-heading" className="m-0 text-base font-semibold text-ink">
              {copy.email.title}
            </h2>
            <p className="m-0 text-[13px] text-muted">{copy.email.subtitle}</p>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <IconBox>
                <MailIcon size={17} />
              </IconBox>
              <div className="flex min-w-0 flex-col">
                <span className="truncate text-[15px] font-medium text-ink">{displayEmail}</span>
                <span className="text-[13px] text-muted">{copy.email.hint}</span>
              </div>
            </div>
            <StatusPill tone={emailConfirmed ? 'success' : 'neutral'}>
              {emailConfirmed ? <CheckIcon size={13} /> : null}
              {emailConfirmed ? copy.email.confirmedBadge : copy.email.pendingBadge}
            </StatusPill>
          </div>
        </section>

        {hasEmailProvider ? (
          <section
            aria-labelledby="security-password-heading"
            className="flex flex-col gap-4 rounded-card border border-line-soft bg-surface p-5 sm:p-6"
          >
            <h2 id="security-password-heading" className="m-0 text-base font-semibold text-ink">
              {copy.password.title}
            </h2>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-3">
                <IconBox>
                  <KeyIcon size={17} />
                </IconBox>
                <div className="flex min-w-0 flex-col">
                  <span className="text-[15px] font-semibold tracking-wider text-ink">
                    {copy.password.mask}
                  </span>
                  <span className="text-[13px] text-muted">{copy.password.hint}</span>
                </div>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setActiveDialog('change_password')}
                className="w-full sm:w-auto"
              >
                {copy.password.changeCta}
              </Button>
            </div>
          </section>
        ) : null}

        <section
          aria-labelledby="security-methods-heading"
          className="flex flex-col gap-4 rounded-card border border-line-soft bg-surface p-5 sm:p-6"
        >
          <div className="flex flex-col gap-0.5">
            <h2 id="security-methods-heading" className="m-0 text-base font-semibold text-ink">
              {copy.signInMethods.title}
            </h2>
            <p className="m-0 text-[13px] text-muted">{copy.signInMethods.subtitle}</p>
          </div>

          <ul className="m-0 flex list-none flex-col divide-y divide-line-soft p-0">
            <li className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
              <div className="flex min-w-0 items-center gap-3">
                <IconBox>
                  <MailIcon size={17} />
                </IconBox>
                <div className="flex min-w-0 flex-col">
                  <span className="text-sm font-medium text-ink">
                    {copy.signInMethods.emailLabel}
                  </span>
                  <span className="truncate text-[13px] text-muted">{displayEmail}</span>
                </div>
              </div>
              <StatusPill tone={hasEmailProvider ? 'success' : 'neutral'}>
                {hasEmailProvider ? copy.signInMethods.activeBadge : common.comingSoon}
              </StatusPill>
            </li>

            <li className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
              <div className="flex min-w-0 items-center gap-3">
                <IconBox>
                  <GoogleLogo size={16} />
                </IconBox>
                <div className="flex min-w-0 flex-col">
                  <span className="text-sm font-medium text-ink">
                    {copy.signInMethods.googleLabel}
                  </span>
                  <span className="text-[13px] text-muted">{copy.signInMethods.googleHint}</span>
                </div>
              </div>
              <StatusPill tone={hasGoogleProvider ? 'success' : 'neutral'}>
                {hasGoogleProvider ? copy.signInMethods.activeBadge : common.comingSoon}
              </StatusPill>
            </li>

            <li className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
              <div className="flex min-w-0 items-center gap-3">
                <IconBox>
                  <AppleLogo size={16} />
                </IconBox>
                <div className="flex min-w-0 flex-col">
                  <span className="text-sm font-medium text-ink">
                    {copy.signInMethods.appleLabel}
                  </span>
                  <span className="text-[13px] text-muted">{copy.signInMethods.appleHint}</span>
                </div>
              </div>
              <StatusPill tone={hasAppleProvider ? 'success' : 'neutral'}>
                {hasAppleProvider ? copy.signInMethods.activeBadge : common.comingSoon}
              </StatusPill>
            </li>
          </ul>
        </section>

        <section
          aria-labelledby="security-sessions-heading"
          className="flex flex-col gap-4 rounded-card border border-line-soft bg-surface p-5 sm:p-6"
        >
          <h2 id="security-sessions-heading" className="m-0 text-base font-semibold text-ink">
            {copy.sessions.title}
          </h2>

          {sessionsError === null ? null : <InlineAlert tone="danger">{sessionsError}</InlineAlert>}

          <div className="flex flex-col divide-y divide-line-soft">
            <div className="flex items-center justify-between gap-3 pb-3.5">
              <div className="flex min-w-0 items-center gap-3">
                <IconBox>
                  <MonitorIcon size={17} />
                </IconBox>
                <div className="flex min-w-0 flex-col">
                  <span className="text-sm font-medium text-ink">{copy.sessions.currentTitle}</span>
                  <span className="text-[13px] text-muted">
                    {deviceLabel}
                    {copy.sessions.activeNowSuffix}
                  </span>
                </div>
              </div>
              <StatusPill tone="success">{copy.sessions.hereBadge}</StatusPill>
            </div>

            <div className="flex flex-col gap-3 pt-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-3">
                <IconBox>
                  <LogOutIcon size={17} />
                </IconBox>
                <div className="flex min-w-0 flex-col">
                  <span className="text-sm font-medium text-ink">{copy.sessions.othersTitle}</span>
                  <span className="text-[13px] text-muted">{copy.sessions.othersHint}</span>
                </div>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setActiveDialog('sign_out_others')}
                className="w-full sm:w-auto"
              >
                <span className="sm:hidden">{copy.sessions.othersCtaMobile}</span>
                <span className="hidden sm:inline">{copy.sessions.othersCtaDesktop}</span>
              </Button>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="security-delete-heading"
          className="flex flex-col gap-3 rounded-card border border-danger/25 bg-surface p-5 sm:p-6"
        >
          <h2 id="security-delete-heading" className="m-0 text-base font-semibold text-danger">
            {copy.deleteAccount.title}
          </h2>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <IconBox tone="danger">
                <TrashIcon size={17} />
              </IconBox>
              <div className="flex min-w-0 flex-col">
                <span className="text-sm font-medium text-ink">{copy.deleteAccount.rowTitle}</span>
                <span className="text-[13px] text-muted">{copy.deleteAccount.rowHint}</span>
              </div>
            </div>
            <StatusPill tone="neutral">{common.comingSoon}</StatusPill>
          </div>
        </section>
      </div>

      <ChangePasswordModal
        open={activeDialog === 'change_password'}
        onClose={() => setActiveDialog('none')}
      />

      <ConfirmDialog
        open={activeDialog === 'sign_out_others'}
        title={copy.sessions.confirmTitle}
        description={
          <p className="m-0">
            {copy.sessions.confirmTextStart}
            <strong className="font-semibold text-ink">{copy.sessions.confirmTextBold}</strong>
            {copy.sessions.confirmTextEnd}
          </p>
        }
        confirmLabel={copy.sessions.confirmCta}
        confirmVariant="primary"
        cancelLabel={common.cancel}
        closeLabel={common.closeModal}
        pending={closingOthers}
        onConfirm={() => {
          void handleConfirmSignOutOthers()
        }}
        onClose={() => setActiveDialog('none')}
      />
    </div>
  )
}
