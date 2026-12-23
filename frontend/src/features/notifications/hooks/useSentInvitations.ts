'use client'

import { useCallback, useEffect, useReducer, useState } from 'react'
import { formatAddedDate } from '@/lib/format-date'
import {
  cancelSentLinkRequestAction,
  dismissEmailInvitationAction,
  getSentInvitationsAction,
  resendEmailInvitationAction,
} from '@/features/notifications/actions'
import { notificationsCopy } from '@/features/notifications/copy'
import {
  createInitialSentInvitationsState,
  sentInvitationsReducer,
} from '@/features/notifications/hooks/sentInvitations.reducer'
import type {
  SentEmailInvitationItem,
  SentInvitationsData,
  SentLinkRequestItem,
} from '@/features/notifications/types'
import { useNotifications } from '@/providers/NotificationsProvider'
import { useToast } from '@/providers/ToastProvider'

type UseSentInvitationsOptions = {
  initialData?: SentInvitationsData | null
  onSentItemRemoved?: () => void
}

function startOfLocalDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
}

export function formatResendUnlock(isoDate: string, now: Date = new Date()): string {
  const { sent } = notificationsCopy
  const date = new Date(isoDate)
  if (Number.isNaN(date.getTime())) {
    return sent.resendUnlockFallback
  }
  const time = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
  const dayDiff = Math.round((startOfLocalDay(date) - startOfLocalDay(now)) / 86_400_000)
  if (dayDiff === 0) {
    return sent.resendUnlockToday(time)
  }
  if (dayDiff === 1) {
    return sent.resendUnlockTomorrow(time)
  }
  const formattedDate = formatAddedDate(isoDate)
  return formattedDate === ''
    ? sent.resendUnlockFallback
    : sent.resendUnlockDate(formattedDate, time)
}

export function useSentInvitations({ initialData, onSentItemRemoved }: UseSentInvitationsOptions) {
  const toast = useToast()
  const { notifyChanged } = useNotifications()
  const { sent, toasts } = notificationsCopy

  const [state, dispatch] = useReducer(
    sentInvitationsReducer,
    initialData,
    createInitialSentInvitationsState,
  )
  const [resendEmailInput, setResendEmailInput] = useState('')

  const reloadSent = useCallback(async () => {
    dispatch({ type: 'load_start' })
    try {
      const result = await getSentInvitationsAction()
      if (!result.ok) {
        dispatch({ type: 'load_error' })
        return
      }
      dispatch({ type: 'load_success', data: result.data })
    } catch {
      dispatch({ type: 'load_error' })
    }
  }, [])

  useEffect(() => {
    if (initialData !== undefined) {
      return
    }
    let active = true
    void getSentInvitationsAction()
      .then((result) => {
        if (!active) {
          return
        }
        if (!result.ok) {
          dispatch({ type: 'load_error' })
          return
        }
        dispatch({ type: 'load_success', data: result.data })
      })
      .catch(() => {
        if (active) {
          dispatch({ type: 'load_error' })
        }
      })
    return () => {
      active = false
    }
  }, [initialData])

  async function handleLoadMore() {
    if (state.nextCursor === null || state.loadingMore) {
      return
    }
    dispatch({ type: 'load_more_start' })
    try {
      const result = await getSentInvitationsAction(state.nextCursor)
      if (!result.ok) {
        toast.error(result.error.message)
        dispatch({ type: 'load_more_done' })
        return
      }
      dispatch({ type: 'load_more_success', data: result.data })
    } catch {
      toast.error(toasts.actionError)
      dispatch({ type: 'load_more_done' })
    }
  }

  async function handleConfirmCancelLink() {
    const target = state.pendingCancelLink
    if (target === null || state.busyId !== null) {
      return
    }
    dispatch({ type: 'action_start', id: target.id })
    try {
      const result = await cancelSentLinkRequestAction(target.person.id)
      if (!result.ok) {
        toast.error(result.error.message)
        dispatch({ type: 'close_cancel_link' })
        dispatch({ type: 'action_done' })
        await reloadSent()
        return
      }
      dispatch({ type: 'link_canceled', linkRequestId: target.id })
      onSentItemRemoved?.()
      toast.success(sent.linkCanceledToast)
      notifyChanged()
    } catch {
      toast.error(toasts.actionError)
      dispatch({ type: 'action_done' })
    }
  }

  async function handleConfirmDismissEmail() {
    const target = state.pendingDismissEmail
    if (target === null || state.busyId !== null) {
      return
    }
    dispatch({ type: 'action_start', id: target.id })
    try {
      const result = await dismissEmailInvitationAction(target.id)
      if (!result.ok) {
        toast.error(result.error.message)
        dispatch({ type: 'close_dismiss_email' })
        dispatch({ type: 'action_done' })
        await reloadSent()
        return
      }
      dispatch({ type: 'email_dismissed', invitationId: target.id })
      onSentItemRemoved?.()
      toast.success(sent.emailDismissedToast)
    } catch {
      toast.error(toasts.actionError)
      dispatch({ type: 'action_done' })
    }
  }

  async function performResend(item: SentEmailInvitationItem, email?: string) {
    dispatch({ type: 'action_start', id: item.id })
    try {
      const outcome = await resendEmailInvitationAction(item.id, email)
      if (!outcome.ok) {
        if (outcome.code === 'VALIDATION_ERROR') {
          if (email !== undefined) {
            dispatch({ type: 'resend_validation_error', message: outcome.message })
          } else {
            toast.error(outcome.message)
            dispatch({ type: 'action_done' })
          }
          return
        }
        if (outcome.code === 'EMAIL_INVITATION_LIMIT_REACHED') {
          dispatch({ type: 'resend_limit_reached', message: outcome.message })
          return
        }
        toast.error(outcome.message)
        dispatch({ type: 'action_done' })
        if (outcome.code === 'NOT_FOUND') {
          dispatch({ type: 'close_resend_modal' })
          await reloadSent()
        }
        return
      }
      toast.info(sent.emailResentToast)
      const refreshed = await getSentInvitationsAction()
      if (refreshed.ok) {
        dispatch({ type: 'resend_success', data: refreshed.data })
        return
      }
      dispatch({ type: 'email_dismissed', invitationId: item.id })
      dispatch({ type: 'close_resend_modal' })
    } catch {
      toast.error(toasts.actionError)
      dispatch({ type: 'action_done' })
    }
  }

  function handleResendClick(item: SentEmailInvitationItem) {
    if (item.canResendAt !== null || state.busyId !== null) {
      return
    }
    if (item.needsEmailToResend) {
      setResendEmailInput('')
      dispatch({ type: 'open_resend_modal', item })
      return
    }
    void performResend(item)
  }

  function handleResendModalSubmit() {
    if (state.resendEmailTarget === null || state.busyId !== null) {
      return
    }
    void performResend(state.resendEmailTarget, resendEmailInput)
  }

  function openCancelLink(item: SentLinkRequestItem) {
    dispatch({ type: 'open_cancel_link', item })
  }

  function closeCancelLink() {
    dispatch({ type: 'close_cancel_link' })
  }

  function openDismissEmail(item: SentEmailInvitationItem) {
    dispatch({ type: 'open_dismiss_email', item })
  }

  function closeDismissEmail() {
    dispatch({ type: 'close_dismiss_email' })
  }

  function closeResendModal() {
    dispatch({ type: 'close_resend_modal' })
  }

  function handleResendEmailInputChange(value: string) {
    setResendEmailInput(value)
    dispatch({ type: 'clear_resend_error' })
  }

  return {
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
  }
}
