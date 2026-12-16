'use client'

import { useCallback, useEffect, useReducer } from 'react'
import { Avatar } from '@/components/atoms/Avatar'
import { avatarToneFor } from '@/components/atoms/avatar-tone'
import { Button } from '@/components/atoms/Button'
import { ButtonLink, TextLink } from '@/components/atoms/Link'
import { Radio } from '@/components/atoms/Radio'
import { InlineAlert } from '@/components/molecules/InlineAlert'
import { Modal } from '@/components/molecules/Modal'
import { SearchInput } from '@/components/molecules/SearchInput'
import { callServerAction } from '@/lib/action-result'
import { initialsOf } from '@/lib/initials'
import { routes } from '@/lib/routes'
import {
  createFamilyInvitationAction,
  listInvitablePersonsAction,
} from '@/features/membership/actions'
import { membershipCopy } from '@/features/membership/copy'
import {
  INITIAL_INVITE_FAMILY_STATE,
  inviteFamilyModalReducer,
} from '@/features/membership/hooks/inviteFamilyModal.reducer'
import type { SentFamilyInvitationItem } from '@/features/membership/types'
import { useToast } from '@/providers/ToastProvider'

type InviteFamilyModalProps = {
  open: boolean
  isFull: boolean
  limitBytes: number
  maxAccounts: number
  onClose: () => void
  onInvited: (invitation: SentFamilyInvitationItem) => void
}

export function InviteFamilyModal({
  open,
  isFull,
  limitBytes,
  maxAccounts,
  onClose,
  onInvited,
}: InviteFamilyModalProps) {
  const toast = useToast()
  const copy = membershipCopy.family.inviteModal
  const familyCopy = membershipCopy.family
  const common = membershipCopy.common
  const [state, dispatch] = useReducer(inviteFamilyModalReducer, INITIAL_INVITE_FAMILY_STATE)

  const loadPersons = useCallback(async () => {
    dispatch({ type: 'load_start' })
    const result = await callServerAction(() => listInvitablePersonsAction(), copy.loadError)
    if (!result.ok) {
      dispatch({ type: 'load_error', message: result.error.message })
      return
    }
    dispatch({ type: 'load_success', items: result.data })
  }, [copy.loadError])

  useEffect(() => {
    if (!open || isFull) {
      return
    }
    void loadPersons()
  }, [open, isFull, loadPersons])

  function handleClose() {
    if (state.submitting) {
      return
    }
    dispatch({ type: 'reset' })
    onClose()
  }

  async function handleInvite() {
    if (state.selectedPersonId === null || state.submitting) {
      return
    }
    const personId = state.selectedPersonId
    dispatch({ type: 'submit_start' })
    const result = await callServerAction(
      () => createFamilyInvitationAction(personId),
      membershipCopy.errors.unexpected,
    )
    if (!result.ok) {
      dispatch({ type: 'submit_error', message: result.error.message })
      void loadPersons()
      return
    }
    dispatch({ type: 'submit_done' })
    toast.success(membershipCopy.toasts.invited(result.data.user.displayName))
    onInvited(result.data)
    dispatch({ type: 'reset' })
    onClose()
  }

  if (isFull) {
    return (
      <Modal
        open={open}
        title={familyCopy.fullTitle}
        closeLabel={common.close}
        onClose={handleClose}
        size="sm"
      >
        <div className="flex flex-col gap-5">
          <p className="m-0 text-sm leading-relaxed text-ink-soft">
            {familyCopy.fullDescription(maxAccounts)}
          </p>
          <div className="flex justify-end">
            <Button size="sm" onClick={handleClose}>
              {common.understood}
            </Button>
          </div>
        </div>
      </Modal>
    )
  }

  const normalizedQuery = state.search.trim().toLowerCase()
  const filteredItems =
    normalizedQuery === ''
      ? state.items
      : state.items.filter(
          (item) =>
            item.displayName.toLowerCase().includes(normalizedQuery) ||
            item.username.toLowerCase().includes(normalizedQuery) ||
            (item.relationship?.toLowerCase().includes(normalizedQuery) ?? false),
        )
  const selectedItem = state.items.find((item) => item.personId === state.selectedPersonId) ?? null
  const bullets = copy.bullets(limitBytes, maxAccounts)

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
        {state.submitError !== null ? (
          <InlineAlert tone="danger">{state.submitError}</InlineAlert>
        ) : null}

        {state.loading ? (
          <p role="status" className="m-0 py-6 text-center text-sm text-muted">
            {copy.loading}
          </p>
        ) : state.loadError !== null ? (
          <div className="flex flex-col items-center gap-3 py-4 text-center">
            <InlineAlert tone="danger">{state.loadError}</InlineAlert>
            <Button variant="secondary" size="sm" onClick={() => void loadPersons()}>
              {common.retry}
            </Button>
          </div>
        ) : state.items.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl bg-canvas px-5 py-6 text-center">
            <p className="m-0 text-sm font-semibold text-ink">{copy.missingTitle}</p>
            <p className="m-0 text-xs leading-relaxed text-muted">{copy.missingDescription}</p>
            <ButtonLink href={routes.persons} variant="secondary" size="sm">
              {copy.missingCta}
            </ButtonLink>
          </div>
        ) : (
          <>
            <SearchInput
              size="sm"
              value={state.search}
              placeholder={copy.searchPlaceholder}
              onChange={(event) => dispatch({ type: 'set_search', value: event.target.value })}
              onClear={() => dispatch({ type: 'set_search', value: '' })}
              clearLabel={common.close}
            />

            <div
              role="radiogroup"
              aria-label={copy.title}
              className="flex max-h-[240px] flex-col gap-2 overflow-y-auto pr-1"
            >
              {filteredItems.map((person) => {
                const disabled = person.status !== 'available'
                const selected = state.selectedPersonId === person.personId
                return (
                  <label
                    key={person.personId}
                    className={`flex items-center justify-between gap-3 rounded-2xl border p-3 transition-colors ${
                      disabled
                        ? 'cursor-not-allowed border-line-soft bg-canvas/50 opacity-60'
                        : selected
                          ? 'cursor-pointer border-primary/50 bg-primary-soft/45'
                          : 'cursor-pointer border-line-soft bg-surface hover:bg-surface-hover'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <Radio
                        name="family-invite-person"
                        value={person.personId}
                        checked={selected}
                        disabled={disabled}
                        onChange={() =>
                          dispatch({ type: 'select_person', personId: person.personId })
                        }
                      />
                      <Avatar
                        src={person.avatarUrl}
                        alt={person.displayName}
                        initials={initialsOf(person.displayName)}
                        size="xs"
                        tone={avatarToneFor(person.userId)}
                      />
                      <div className="flex min-w-0 flex-col">
                        <span className="truncate text-sm font-medium text-ink">
                          {person.displayName}
                        </span>
                        <span className="truncate text-xs text-muted">
                          {person.relationship !== null
                            ? `${person.relationship} · @${person.username}`
                            : `@${person.username}`}
                        </span>
                      </div>
                    </div>
                    {person.status === 'in_plan' ? (
                      <span className="flex-none text-xs font-medium text-muted">
                        {copy.inPlanStatus}
                      </span>
                    ) : person.status === 'invited' ? (
                      <span className="flex-none text-xs font-medium text-primary">
                        {copy.invitedStatus}
                      </span>
                    ) : null}
                  </label>
                )
              })}
            </div>

            <div className="rounded-2xl bg-canvas px-4 py-3 text-xs text-muted">
              <strong className="font-semibold text-ink">{copy.missingTitle}</strong>{' '}
              {copy.missingDescription}{' '}
              <TextLink href={routes.persons} className="font-semibold">
                {copy.missingCta}
              </TextLink>
            </div>
          </>
        )}

        <ul className="m-0 flex list-disc flex-col gap-1.5 pl-5 text-xs leading-relaxed text-ink-soft">
          {bullets.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>

        <p className="m-0 text-xs text-muted">{copy.note}</p>

        <div className="flex flex-wrap justify-end gap-2 pt-1">
          <Button variant="secondary" size="sm" disabled={state.submitting} onClick={handleClose}>
            {common.cancel}
          </Button>
          <Button
            size="sm"
            loading={state.submitting}
            disabled={selectedItem === null || state.submitting}
            onClick={() => void handleInvite()}
          >
            {selectedItem === null
              ? copy.submitGeneric
              : copy.submitNamed(selectedItem.displayName)}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
