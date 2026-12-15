'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useReducer } from 'react'
import { Avatar, avatarToneFor } from '@/components/atoms/Avatar'
import { Button } from '@/components/atoms/Button'
import { CheckIcon } from '@/components/atoms/icons'
import { Radio } from '@/components/atoms/Radio'
import { Spinner } from '@/components/atoms/Spinner'
import { UnstyledButton } from '@/components/atoms/UnstyledButton'
import { Modal } from '@/components/molecules/Modal'
import { SearchInput } from '@/components/molecules/SearchInput'
import { TextField } from '@/components/molecules/TextField'
import { appCopy } from '@/lib/app-copy'
import { initialsOf } from '@/lib/initials'
import { listPersonsPageAction } from '@/features/persons/actions'
import { personsCopy } from '@/features/persons/copy'
import {
  acceptLinkRequestReducer,
  INITIAL_ACCEPT_STATE,
  type CandidateOption,
} from '@/features/persons/hooks/acceptLinkRequest.reducer'
import {
  acceptLinkRequestAction,
  declineLinkRequestAction,
  getLinkRequestDetailAction,
} from '@/features/persons/link-actions'
import { useNotifications } from '@/providers/NotificationsProvider'
import { useToast } from '@/providers/ToastProvider'

const SEARCH_DEBOUNCE_MS = 280

type AcceptLinkRequestModalProps = {
  linkRequestId: string
  onClose: () => void
}

export function AcceptLinkRequestModal({ linkRequestId, onClose }: AcceptLinkRequestModalProps) {
  const router = useRouter()
  const toast = useToast()
  const notifications = useNotifications()
  const { acceptModal, form, toasts } = personsCopy
  const [state, dispatch] = useReducer(acceptLinkRequestReducer, INITIAL_ACCEPT_STATE)

  useEffect(() => {
    let active = true
    dispatch({ type: 'load_start' })
    void getLinkRequestDetailAction(linkRequestId)
      .then((result) => {
        if (!active) {
          return
        }
        if (!result.ok) {
          dispatch({ type: 'load_error', message: result.error.message })
          return
        }
        if (result.data.status !== 'pending') {
          toast.info(acceptModal.notPendingError)
          notifications.notifyChanged()
          onClose()
          return
        }
        dispatch({ type: 'load_success', detail: result.data })
      })
      .catch(() => {
        if (active) {
          dispatch({ type: 'load_error', message: acceptModal.loadError })
        }
      })
    return () => {
      active = false
    }
  }, [
    linkRequestId,
    acceptModal.loadError,
    acceptModal.notPendingError,
    notifications,
    onClose,
    toast,
  ])

  useEffect(() => {
    const trimmed = state.searchQuery.trim()
    if (trimmed === '' || state.mode !== 'existing') {
      return
    }
    let active = true
    const timer = window.setTimeout(() => {
      dispatch({ type: 'search_start' })
      void listPersonsPageAction({ q: trimmed, tagId: '', account: 'unlinked' })
        .then((result) => {
          if (!active) {
            return
          }
          if (!result.ok) {
            dispatch({ type: 'search_done' })
            return
          }
          const options: CandidateOption[] = result.data.items.map((person) => ({
            personId: person.id,
            displayName: person.displayName,
            relationship: person.relationship,
            avatarUrl: person.avatarUrl,
            matchesName: false,
          }))
          dispatch({ type: 'search_success', results: options })
        })
        .catch(() => {
          if (active) {
            dispatch({ type: 'search_done' })
          }
        })
    }, SEARCH_DEBOUNCE_MS)

    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [state.searchQuery, state.mode])

  const detail = state.detail
  const candidates =
    state.searchQuery.trim() !== '' && state.searchResults !== null
      ? state.searchResults
      : (detail?.suggestions ?? [])
  const selectedCandidate =
    candidates.find((item) => item.personId === state.selectedPersonId) ??
    detail?.suggestions.find((item) => item.personId === state.selectedPersonId) ??
    null
  const canSubmitAccept =
    detail !== null &&
    !state.submitting &&
    (detail.alreadyLinkedPerson !== null || state.mode === 'new' || state.selectedPersonId !== null)

  async function handleAccept() {
    if (detail === null || !canSubmitAccept) {
      return
    }
    dispatch({ type: 'set_submitting', submitting: true })
    try {
      const body =
        detail.alreadyLinkedPerson !== null
          ? ({ mode: 'already_linked' } as const)
          : state.mode === 'existing' && state.selectedPersonId !== null
            ? ({ mode: 'existing', personId: state.selectedPersonId } as const)
            : ({
                mode: 'new',
                nickname: state.nickname.trim() === '' ? null : state.nickname.trim(),
                relationship: state.relationship.trim() === '' ? null : state.relationship.trim(),
              } as const)
      const result = await acceptLinkRequestAction(linkRequestId, body)
      if (!result.ok) {
        toast.error(result.error.message)
        if (result.error.message === personsCopy.linkErrors.notPending) {
          notifications.notifyChanged()
          onClose()
        }
        return
      }
      toast.success(toasts.linkAccepted(detail.from.displayName))
      notifications.notifyChanged()
      router.refresh()
      onClose()
    } catch {
      toast.error(appCopy.errors.unexpected)
    } finally {
      dispatch({ type: 'set_submitting', submitting: false })
    }
  }

  async function handleDecline() {
    if (detail === null || state.submitting) {
      return
    }
    dispatch({ type: 'set_submitting', submitting: true })
    try {
      const result = await declineLinkRequestAction(linkRequestId)
      if (!result.ok) {
        toast.error(result.error.message)
        notifications.notifyChanged()
        onClose()
        return
      }
      toast.success(toasts.linkDeclined)
      notifications.notifyChanged()
      router.refresh()
      onClose()
    } catch {
      toast.error(appCopy.errors.unexpected)
    } finally {
      dispatch({ type: 'set_submitting', submitting: false })
    }
  }

  const firstName = detail?.from.displayName.split(/\s+/)[0] ?? ''

  return (
    <Modal
      open
      busy={state.submitting}
      ariaLabel={acceptModal.ariaLabel}
      closeLabel={form.closeModal}
      onClose={onClose}
      size="md"
    >
      {state.loading ? (
        <div role="status" className="flex flex-col items-center gap-3 py-10 text-sm text-muted">
          <Spinner />
          <span>{acceptModal.loadingText}</span>
        </div>
      ) : state.loadError !== null || detail === null ? (
        <div className="flex flex-col items-center gap-4 py-8 text-center">
          <p className="m-0 text-sm text-ink">{state.loadError ?? acceptModal.loadError}</p>
          <Button variant="secondary" size="sm" onClick={onClose}>
            {form.cancel}
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          <div className="flex items-center gap-3.5 pr-6">
            <Avatar
              src={detail.from.avatarUrl}
              alt={detail.from.displayName}
              initials={initialsOf(detail.from.displayName)}
              size="md"
              tone={avatarToneFor(detail.from.userId)}
            />
            <div className="min-w-0">
              <p className="m-0 truncate text-base font-semibold text-ink">
                {detail.from.displayName}
              </p>
              <p className="m-0 truncate text-xs text-muted">@{detail.from.username}</p>
            </div>
          </div>

          <p className="m-0 text-sm text-ink-soft">
            {detail.theirLabel !== null
              ? acceptModal.headerWithLabel(detail.theirLabel)
              : acceptModal.headerPlain}
          </p>

          {detail.alreadyLinkedPerson !== null ? (
            <div className="rounded-2xl border border-primary/25 bg-primary-soft/50 p-4 text-sm text-ink">
              {acceptModal.alreadyLinkedNotice(detail.alreadyLinkedPerson.displayName)}
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <h3 className="m-0 font-serif text-xl font-medium text-ink">
                {acceptModal.question(firstName)}
              </h3>

              <div
                className={`rounded-2xl border p-3.5 transition-colors ${
                  state.mode === 'existing'
                    ? 'border-primary bg-primary-soft/35'
                    : 'border-line-soft bg-surface'
                }`}
              >
                <label className="flex cursor-pointer items-start gap-2.5">
                  <Radio
                    name="accept-link-mode"
                    checked={state.mode === 'existing'}
                    onChange={() => dispatch({ type: 'set_mode', mode: 'existing' })}
                  />
                  <div>
                    <span className="block text-sm font-semibold text-ink">
                      {acceptModal.optionExistingTitle}
                    </span>
                    <span className="block text-xs text-muted">
                      {acceptModal.optionExistingSubtitle}
                    </span>
                  </div>
                </label>

                {state.mode === 'existing' ? (
                  <div className="mt-3 flex flex-col gap-2.5">
                    <SearchInput
                      size="sm"
                      value={state.searchQuery}
                      onChange={(event) =>
                        dispatch({ type: 'set_search_query', query: event.target.value })
                      }
                      placeholder={acceptModal.searchUnlinkedPlaceholder}
                    />

                    {state.searching ? (
                      <p
                        role="status"
                        className="m-0 flex items-center gap-2 py-2 text-xs text-muted"
                      >
                        <Spinner size={14} />
                        {personsCopy.userSearch.searching}
                      </p>
                    ) : candidates.length === 0 ? (
                      <p className="m-0 py-2 text-xs text-muted">{acceptModal.noUnlinkedMatches}</p>
                    ) : (
                      <ul className="m-0 flex max-h-48 list-none flex-col gap-1.5 overflow-y-auto p-0">
                        {candidates.map((candidate) => {
                          const selected = state.selectedPersonId === candidate.personId
                          return (
                            <li key={candidate.personId}>
                              <UnstyledButton
                                onClick={() =>
                                  dispatch({ type: 'select_person', personId: candidate.personId })
                                }
                                className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors ${
                                  selected
                                    ? 'border-primary bg-surface'
                                    : 'border-line-soft bg-surface/70 hover:bg-surface'
                                }`}
                              >
                                <div className="flex min-w-0 items-center gap-2.5">
                                  <Avatar
                                    src={candidate.avatarUrl}
                                    alt={candidate.displayName}
                                    initials={initialsOf(candidate.displayName)}
                                    size="xs"
                                    tone={avatarToneFor(candidate.personId)}
                                  />
                                  <div className="min-w-0">
                                    <p className="m-0 truncate text-sm font-medium text-ink">
                                      {candidate.displayName}
                                    </p>
                                    <p className="m-0 truncate text-xs text-muted">
                                      {[
                                        candidate.relationship,
                                        candidate.matchesName ? acceptModal.matchesNameBadge : null,
                                      ]
                                        .filter((part): part is string => part !== null)
                                        .join(' · ')}
                                    </p>
                                  </div>
                                </div>
                                {selected ? (
                                  <CheckIcon size={16} className="flex-none text-primary" />
                                ) : null}
                              </UnstyledButton>
                            </li>
                          )
                        })}
                      </ul>
                    )}

                    {selectedCandidate !== null ? (
                      <p className="m-0 text-xs text-muted">
                        {acceptModal.keepDataHint(selectedCandidate.displayName)}
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </div>

              <div
                className={`rounded-2xl border p-3.5 transition-colors ${
                  state.mode === 'new'
                    ? 'border-primary bg-primary-soft/35'
                    : 'border-line-soft bg-surface'
                }`}
              >
                <label className="flex cursor-pointer items-start gap-2.5">
                  <Radio
                    name="accept-link-mode"
                    checked={state.mode === 'new'}
                    onChange={() => dispatch({ type: 'set_mode', mode: 'new' })}
                  />
                  <div>
                    <span className="block text-sm font-semibold text-ink">
                      {acceptModal.optionNewTitle}
                    </span>
                    <span className="block text-xs text-muted">
                      {acceptModal.optionNewSubtitle}
                    </span>
                  </div>
                </label>

                {state.mode === 'new' ? (
                  <div className="mt-3 flex flex-col gap-3">
                    <TextField
                      id="accept-link-nickname"
                      size="sm"
                      label={acceptModal.nicknameLabel}
                      hint={acceptModal.nicknameHint}
                      maxLength={50}
                      value={state.nickname}
                      onChange={(event) =>
                        dispatch({ type: 'set_nickname', value: event.target.value })
                      }
                      placeholder={detail.from.displayName}
                    />
                    <TextField
                      id="accept-link-relationship"
                      size="sm"
                      label={acceptModal.relationshipLabel}
                      maxLength={50}
                      value={state.relationship}
                      onChange={(event) =>
                        dispatch({ type: 'set_relationship', value: event.target.value })
                      }
                      placeholder={acceptModal.relationshipPlaceholder}
                    />
                  </div>
                ) : null}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between gap-3 border-t border-divider-soft pt-4">
            <Button
              variant="ghost"
              size="sm"
              disabled={state.submitting}
              onClick={() => void handleDecline()}
            >
              {acceptModal.declineButton}
            </Button>
            <Button size="sm" disabled={!canSubmitAccept} onClick={() => void handleAccept()}>
              {state.submitting ? <Spinner size={15} /> : null}
              {acceptModal.acceptButton}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  )
}
