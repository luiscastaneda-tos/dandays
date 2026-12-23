'use client'

import { Button } from '@/components/atoms/Button'
import { SendIcon } from '@/components/atoms/icons'
import { ButtonLink } from '@/components/atoms/Link'
import { ConfirmDialog } from '@/components/molecules/ConfirmDialog'
import { InlineAlert } from '@/components/molecules/InlineAlert'
import { routes } from '@/lib/routes'
import { ResendEmailInvitationModal } from '@/features/notifications/components/ResendEmailInvitationModal'
import { SentEmailInvitationRow } from '@/features/notifications/components/SentEmailInvitationRow'
import { SentLinkRequestRow } from '@/features/notifications/components/SentLinkRequestRow'
import { notificationsCopy } from '@/features/notifications/copy'
import { useSentInvitations } from '@/features/notifications/hooks/useSentInvitations'
import type { SentInvitationsData } from '@/features/notifications/types'

type SentInvitationsPanelProps = {
  initialData?: SentInvitationsData | null
  onSentItemRemoved?: () => void
}

export function SentInvitationsPanel({
  initialData,
  onSentItemRemoved,
}: SentInvitationsPanelProps) {
  const { sent } = notificationsCopy
  const {
    state,
    resendEmailInput,
    reloadSent,
    handleLoadMore,
    handleConfirmCancelLink,
    handleConfirmDismissEmail,
    handleResendClick,
    handleResendModalSubmit,
    openCancelLink,
    closeCancelLink,
    openDismissEmail,
    closeDismissEmail,
    closeResendModal,
    handleResendEmailInputChange,
  } = useSentInvitations({ initialData, onSentItemRemoved })

  if (state.loading) {
    return (
      <div className="flex flex-col gap-3" role="status" aria-label={sent.loading}>
        {[0, 1, 2].map((index) => (
          <div key={index} className="h-20 animate-pulse rounded-2xl bg-surface" />
        ))}
      </div>
    )
  }

  if (state.hasError) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-card border border-line-soft bg-surface px-6 py-12 text-center">
        <p className="m-0 text-base font-semibold text-ink">{sent.errorTitle}</p>
        <p className="m-0 text-sm text-muted">{sent.errorText}</p>
        <Button size="sm" variant="secondary" onClick={() => void reloadSent()}>
          {sent.retry}
        </Button>
      </div>
    )
  }

  const isEmpty = state.linkRequests.length === 0 && state.emailInvitations.length === 0

  if (isEmpty) {
    return (
      <div className="flex flex-col items-center gap-2.5 rounded-card border border-dashed border-line bg-surface/60 px-6 py-14 text-center">
        <span className="inline-flex size-12 items-center justify-center rounded-full bg-primary-soft text-primary">
          <SendIcon size={22} />
        </span>
        <p className="m-0 text-base font-semibold text-ink">{sent.emptyTitle}</p>
        <p className="m-0 max-w-sm text-sm text-muted">{sent.emptyText}</p>
        <ButtonLink href={routes.persons} variant="secondary" size="sm" className="mt-2">
          {sent.emptyCta}
        </ButtonLink>
      </div>
    )
  }

  const isBusy = state.busyId !== null
  const pendingLinkNickname = state.pendingCancelLink?.person.nickname?.trim() ?? ''

  return (
    <div className="flex flex-col gap-6">
      {state.limitError !== null ? (
        <InlineAlert tone="danger">{state.limitError}</InlineAlert>
      ) : null}

      {state.linkRequests.length > 0 ? (
        <section className="flex flex-col gap-2.5">
          <h2 className="m-0 text-xs font-semibold tracking-wide text-muted uppercase">
            {sent.linkRequestsTitle(state.linkRequests.length)}
          </h2>
          <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
            {state.linkRequests.map((item) => (
              <SentLinkRequestRow
                key={item.id}
                item={item}
                isBusy={isBusy}
                onCancelClick={openCancelLink}
              />
            ))}
          </ul>
        </section>
      ) : null}

      {state.emailInvitations.length > 0 ? (
        <section className="flex flex-col gap-2.5">
          <h2 className="m-0 text-xs font-semibold tracking-wide text-muted uppercase">
            {sent.emailInvitationsTitle(state.emailInvitations.length)}
          </h2>
          <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
            {state.emailInvitations.map((item) => (
              <SentEmailInvitationRow
                key={item.id}
                item={item}
                isBusy={isBusy}
                isResending={state.busyId === item.id && state.pendingDismissEmail === null}
                onResendClick={handleResendClick}
                onDismissClick={openDismissEmail}
              />
            ))}
          </ul>
        </section>
      ) : null}

      {state.nextCursor !== null ? (
        <div className="flex justify-center pt-2">
          <Button
            variant="secondary"
            size="sm"
            loading={state.loadingMore}
            disabled={isBusy}
            onClick={() => void handleLoadMore()}
          >
            {sent.loadMore}
          </Button>
        </div>
      ) : null}

      <p className="m-0 text-xs leading-relaxed text-muted">{sent.privacyFootnote}</p>

      <ConfirmDialog
        open={state.pendingCancelLink !== null}
        title={
          state.pendingCancelLink !== null
            ? sent.cancelLinkTitle(state.pendingCancelLink.toUser.username)
            : ''
        }
        description={
          state.pendingCancelLink !== null
            ? pendingLinkNickname !== ''
              ? sent.cancelLinkDescriptionWithPerson(
                  state.pendingCancelLink.toUser.displayName,
                  pendingLinkNickname,
                )
              : sent.cancelLinkDescriptionPlain(state.pendingCancelLink.toUser.displayName)
            : ''
        }
        confirmLabel={sent.cancelLinkConfirm}
        cancelLabel={sent.cancelDialogBack}
        closeLabel={sent.resendModalClose}
        pending={state.pendingCancelLink !== null && state.busyId === state.pendingCancelLink.id}
        onConfirm={() => void handleConfirmCancelLink()}
        onClose={closeCancelLink}
      />

      <ConfirmDialog
        open={state.pendingDismissEmail !== null}
        title={sent.dismissEmailTitle}
        description={sent.dismissEmailDescription}
        confirmLabel={sent.dismissEmailConfirm}
        cancelLabel={sent.cancelDialogBack}
        closeLabel={sent.resendModalClose}
        pending={
          state.pendingDismissEmail !== null && state.busyId === state.pendingDismissEmail.id
        }
        onConfirm={() => void handleConfirmDismissEmail()}
        onClose={closeDismissEmail}
      />

      <ResendEmailInvitationModal
        target={state.resendEmailTarget}
        emailInput={resendEmailInput}
        error={state.resendEmailError}
        busy={state.resendEmailTarget !== null && state.busyId === state.resendEmailTarget.id}
        onEmailChange={handleResendEmailInputChange}
        onSubmit={handleResendModalSubmit}
        onClose={closeResendModal}
      />
    </div>
  )
}
