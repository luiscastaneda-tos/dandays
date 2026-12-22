'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useReducer } from 'react'
import { Avatar } from '@/components/atoms/Avatar'
import { avatarToneFor } from '@/components/atoms/avatar-tone'
import { Button } from '@/components/atoms/Button'
import { CheckIcon, LockIcon, MailIcon } from '@/components/atoms/icons'
import { Spinner } from '@/components/atoms/Spinner'
import { UnstyledButton } from '@/components/atoms/UnstyledButton'
import { Modal } from '@/components/molecules/Modal'
import { SearchInput } from '@/components/molecules/SearchInput'
import { appCopy } from '@/lib/app-copy'
import { initialsOf } from '@/lib/initials'
import { searchUsersAction } from '@/features/persons/actions'
import { personsCopy } from '@/features/persons/copy'
import {
  INITIAL_LINK_PERSON_STATE,
  linkPersonReducer,
} from '@/features/persons/hooks/linkPerson.reducer'
import { sendLinkRequestForPersonAction } from '@/features/persons/link-actions'
import type { UserSearchHit } from '@/features/persons/types'
import { useLinkRequestModal } from '@/providers/LinkRequestModalProvider'
import { useToast } from '@/providers/ToastProvider'

const SEARCH_DEBOUNCE_MS = 300

type LinkPersonModalProps = {
  open: boolean
  personId: string
  personName: string
  onClose: () => void
  onLinked: () => void
  onInviteByEmail?: () => void
}

export function LinkPersonModal({
  open,
  personId,
  personName,
  onClose,
  onLinked,
  onInviteByEmail,
}: LinkPersonModalProps) {
  const router = useRouter()
  const toast = useToast()
  const linkRequestModal = useLinkRequestModal()
  const { linkModal, userSearch, form, profile, toasts } = personsCopy
  const [state, dispatch] = useReducer(linkPersonReducer, INITIAL_LINK_PERSON_STATE)

  const trimmed = state.query.trim()
  const canSearch = trimmed.replace(/^@+/, '').length >= 2

  useEffect(() => {
    if (!open || !canSearch) {
      return
    }
    let active = true
    const timer = window.setTimeout(() => {
      dispatch({ type: 'search_start' })
      void searchUsersAction(trimmed)
        .then((response) => {
          if (!active) {
            return
          }
          if (response.ok) {
            dispatch({ type: 'search_success', query: trimmed, items: response.data })
          } else {
            dispatch({ type: 'search_error', query: trimmed, error: response.error.message })
          }
        })
        .catch(() => {
          if (active) {
            dispatch({ type: 'search_error', query: trimmed, error: userSearch.error })
          }
        })
    }, SEARCH_DEBOUNCE_MS)

    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [open, canSearch, trimmed, userSearch.error])

  async function handleSubmit() {
    if (state.selectedUser === null || state.sending) {
      return
    }
    dispatch({ type: 'set_sending', sending: true })
    try {
      const result = await sendLinkRequestForPersonAction(personId, state.selectedUser.id)
      if (!result.ok) {
        toast.error(result.error.message)
        return
      }
      toast.success(toasts.linkSent(result.data.toUser.username))
      onLinked()
      onClose()
      router.refresh()
    } catch {
      toast.error(appCopy.errors.unexpected)
    } finally {
      dispatch({ type: 'set_sending', sending: false })
    }
  }

  function handleSelectHit(hit: UserSearchHit) {
    if (hit.relationStatus === 'incoming_pending' && hit.linkRequestId !== null) {
      onClose()
      linkRequestModal.openLinkRequest(hit.linkRequestId)
      return
    }
    if (hit.relationStatus !== 'none' || !hit.acceptsRequests) {
      return
    }
    dispatch({ type: 'select_user', user: hit })
  }

  const hits = canSearch && state.lastQuery === trimmed ? state.items : []
  const error = canSearch && state.lastQuery === trimmed ? state.error : null

  return (
    <Modal
      open={open}
      busy={state.sending}
      title={linkModal.title(personName)}
      closeLabel={form.closeModal}
      onClose={onClose}
      size="md"
    >
      <div className="flex flex-col gap-4">
        <p className="m-0 text-sm text-muted">{linkModal.subtitle}</p>

        <SearchInput
          size="md"
          aria-label={userSearch.label}
          placeholder={userSearch.placeholder}
          value={state.query}
          onChange={(event) => dispatch({ type: 'set_query', query: event.target.value })}
        />

        {!canSearch ? (
          <p className="m-0 text-sm text-muted">{userSearch.hint}</p>
        ) : state.searching ? (
          <p role="status" className="m-0 flex items-center gap-2 py-3 text-sm text-muted">
            <Spinner size={16} />
            {userSearch.searching}
          </p>
        ) : error !== null ? (
          <p role="alert" className="m-0 rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">
            {error}
          </p>
        ) : hits.length === 0 ? (
          <div className="flex flex-col items-center gap-1 py-4 text-center">
            <p className="m-0 text-sm font-semibold text-ink">{userSearch.emptyTitle}</p>
            <p className="m-0 max-w-[280px] text-xs text-muted">{userSearch.emptyHint}</p>
          </div>
        ) : (
          <ul className="m-0 flex max-h-60 list-none flex-col gap-2 overflow-y-auto p-0">
            {hits.map((hit) => {
              const selected = state.selectedUser?.id === hit.id
              const selectable = hit.relationStatus === 'none' && hit.acceptsRequests
              return (
                <li key={hit.id}>
                  <UnstyledButton
                    disabled={
                      hit.relationStatus === 'linked' ||
                      hit.relationStatus === 'outgoing_pending' ||
                      (hit.relationStatus === 'none' && !hit.acceptsRequests)
                    }
                    onClick={() => handleSelectHit(hit)}
                    className={`flex w-full items-center justify-between gap-3 rounded-2xl border p-3 text-left transition-colors ${
                      selected
                        ? 'border-primary bg-primary-soft/45'
                        : selectable || hit.relationStatus === 'incoming_pending'
                          ? 'border-line-soft bg-surface hover:bg-surface-hover'
                          : 'border-line-soft bg-canvas/70 opacity-75'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar
                        src={hit.avatarUrl}
                        alt={hit.displayName}
                        initials={initialsOf(hit.displayName)}
                        size="sm"
                        tone={avatarToneFor(hit.id)}
                      />
                      <div className="min-w-0">
                        <p className="m-0 truncate text-sm font-semibold text-ink">
                          {hit.displayName}
                        </p>
                        <p className="m-0 truncate text-xs text-muted">@{hit.username}</p>
                      </div>
                    </div>
                    {hit.relationStatus === 'linked' ? (
                      <span className="rounded-full bg-success-soft px-2.5 py-1 text-[11px] font-semibold text-success">
                        {userSearch.alreadyAdded}
                      </span>
                    ) : hit.relationStatus === 'outgoing_pending' ? (
                      <span className="rounded-full bg-canvas px-2.5 py-1 text-[11px] font-medium text-muted">
                        {userSearch.outgoingPending}
                      </span>
                    ) : hit.relationStatus === 'incoming_pending' ? (
                      <span className="rounded-full bg-primary-soft px-2.5 py-1 text-[11px] font-semibold text-primary-strong">
                        {userSearch.reviewRequest}
                      </span>
                    ) : !hit.acceptsRequests ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-surface-hover px-2.5 py-1 text-[11px] font-medium text-muted">
                        <LockIcon size={11} />
                        {userSearch.notAcceptingRequests}
                      </span>
                    ) : selected ? (
                      <CheckIcon size={18} className="flex-none text-primary" />
                    ) : null}
                  </UnstyledButton>
                </li>
              )
            })}
          </ul>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-divider-soft pt-4">
          {onInviteByEmail !== undefined ? (
            <Button
              variant="ghost"
              size="sm"
              disabled={state.sending}
              onClick={onInviteByEmail}
              className="gap-1.5"
            >
              <MailIcon size={15} />
              {profile.inviteByEmail}
            </Button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2.5">
            <Button variant="secondary" size="sm" disabled={state.sending} onClick={onClose}>
              {linkModal.cancel}
            </Button>
            <Button
              size="sm"
              disabled={state.selectedUser === null || state.sending}
              onClick={() => void handleSubmit()}
            >
              {state.sending ? <Spinner size={15} /> : null}
              {linkModal.sendButton}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  )
}
