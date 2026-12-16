'use client'

import NextLink from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { Avatar } from '@/components/atoms/Avatar'
import { avatarToneFor } from '@/components/atoms/avatar-tone'
import { Button } from '@/components/atoms/Button'
import { LockIcon } from '@/components/atoms/icons'
import { Spinner } from '@/components/atoms/Spinner'
import { SearchInput } from '@/components/molecules/SearchInput'
import { appCopy } from '@/lib/app-copy'
import { initialsOf } from '@/lib/initials'
import { routes } from '@/lib/routes'
import { searchUsersAction } from '@/features/persons/actions'
import { personsCopy } from '@/features/persons/copy'
import { cancelLinkRequestAction, createPersonAndLinkAction } from '@/features/persons/link-actions'
import type { UserSearchHit } from '@/features/persons/types'
import { useLinkRequestModal } from '@/providers/LinkRequestModalProvider'
import { useToast } from '@/providers/ToastProvider'

const SEARCH_DEBOUNCE_MS = 300

type SearchResultState = {
  query: string
  items: UserSearchHit[]
  error: string | null
}

export function UserSearchPanel({ onNavigate }: { onNavigate: () => void }) {
  const router = useRouter()
  const toast = useToast()
  const linkRequestModal = useLinkRequestModal()
  const { userSearch, toasts } = personsCopy
  const [query, setQuery] = useState('')
  const [result, setResult] = useState<SearchResultState | null>(null)
  const [busyUserId, setBusyUserId] = useState<string | null>(null)

  const trimmed = query.trim()
  const normalized = trimmed.replace(/^@+/, '')
  const canSearch = normalized.length >= 2

  useEffect(() => {
    if (!canSearch) {
      return
    }
    let active = true
    const timer = window.setTimeout(() => {
      void searchUsersAction(trimmed)
        .then((response) => {
          if (!active) {
            return
          }
          if (response.ok) {
            setResult({ query: trimmed, items: response.data, error: null })
          } else {
            setResult({ query: trimmed, items: [], error: response.error.message })
          }
        })
        .catch(() => {
          if (active) {
            setResult({ query: trimmed, items: [], error: userSearch.error })
          }
        })
    }, SEARCH_DEBOUNCE_MS)

    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [canSearch, trimmed, userSearch.error])

  async function handleAddAndLink(hit: UserSearchHit) {
    if (busyUserId !== null) {
      return
    }
    setBusyUserId(hit.id)
    try {
      const response = await createPersonAndLinkAction(hit.id)
      if (!response.ok) {
        toast.error(response.error.message)
        return
      }
      setResult((current) =>
        current === null
          ? null
          : {
              ...current,
              items: current.items.map((item) =>
                item.id === hit.id
                  ? {
                      ...item,
                      relationStatus: 'outgoing_pending',
                      personId: response.data.personId,
                      linkRequestId: response.data.pendingLink.linkRequestId,
                    }
                  : item,
              ),
            },
      )
      toast.success(toasts.linkSent(response.data.pendingLink.toUser.username))
      router.refresh()
    } catch {
      toast.error(appCopy.errors.unexpected)
    } finally {
      setBusyUserId(null)
    }
  }

  async function handleCancelOutgoing(hit: UserSearchHit) {
    if (hit.personId === null || busyUserId !== null) {
      return
    }
    setBusyUserId(hit.id)
    try {
      const response = await cancelLinkRequestAction(hit.personId)
      if (!response.ok) {
        toast.error(response.error.message)
        return
      }
      setResult((current) =>
        current === null
          ? null
          : {
              ...current,
              items: current.items.map((item) =>
                item.id === hit.id
                  ? { ...item, relationStatus: 'none', linkRequestId: null }
                  : item,
              ),
            },
      )
      toast.success(toasts.linkCanceled)
      router.refresh()
    } catch {
      toast.error(appCopy.errors.unexpected)
    } finally {
      setBusyUserId(null)
    }
  }

  function handleReviewIncoming(hit: UserSearchHit) {
    if (hit.linkRequestId === null) {
      return
    }
    onNavigate()
    linkRequestModal.openLinkRequest(hit.linkRequestId)
  }

  const isLoading = canSearch && result?.query !== trimmed
  const hits = canSearch && result?.query === trimmed ? result.items : []
  const error = canSearch && result?.query === trimmed ? result.error : null

  return (
    <div className="flex flex-col gap-4">
      <SearchInput
        size="md"
        aria-label={userSearch.label}
        placeholder={userSearch.placeholder}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />

      {!canSearch ? (
        <p className="m-0 text-sm text-muted">{userSearch.hint}</p>
      ) : isLoading ? (
        <p role="status" className="m-0 flex items-center gap-2 py-4 text-sm text-muted">
          <Spinner size={16} />
          {userSearch.searching}
        </p>
      ) : error !== null ? (
        <p role="alert" className="m-0 rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">
          {error}
        </p>
      ) : hits.length === 0 ? (
        <div className="flex flex-col items-center gap-1 py-5 text-center">
          <p className="m-0 text-sm font-semibold text-ink">{userSearch.emptyTitle}</p>
          <p className="m-0 max-w-[280px] text-xs text-muted">{userSearch.emptyHint}</p>
        </div>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
          {hits.map((hit) => {
            const isBusy = busyUserId === hit.id
            return (
              <li
                key={hit.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-line-soft bg-surface p-3"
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
                    <p className="m-0 truncate text-sm font-semibold text-ink">{hit.displayName}</p>
                    <p className="m-0 truncate text-xs text-muted">@{hit.username}</p>
                  </div>
                </div>

                {hit.relationStatus === 'linked' && hit.personId !== null ? (
                  <NextLink
                    href={routes.personDetail(hit.personId)}
                    onClick={onNavigate}
                    className="flex-none rounded-full bg-success-soft px-3 py-1.5 text-xs font-semibold text-success transition-opacity hover:opacity-85"
                  >
                    {userSearch.alreadyAdded}
                  </NextLink>
                ) : hit.relationStatus === 'outgoing_pending' ? (
                  <div className="flex flex-none items-center gap-1.5">
                    {hit.personId !== null ? (
                      <NextLink
                        href={routes.personDetail(hit.personId)}
                        onClick={onNavigate}
                        className="rounded-full bg-primary-soft px-2.5 py-1 text-xs font-medium text-primary-strong transition-opacity hover:opacity-85"
                      >
                        {userSearch.outgoingPending}
                      </NextLink>
                    ) : null}
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={busyUserId !== null}
                      onClick={() => void handleCancelOutgoing(hit)}
                      className="min-h-8 px-2.5 text-xs"
                    >
                      {isBusy ? <Spinner size={13} /> : userSearch.cancelRequest}
                    </Button>
                  </div>
                ) : hit.relationStatus === 'incoming_pending' ? (
                  <Button
                    size="sm"
                    onClick={() => handleReviewIncoming(hit)}
                    className="min-h-9 flex-none px-3 text-xs"
                  >
                    {userSearch.incomingPending} · {userSearch.reviewRequest}
                  </Button>
                ) : !hit.acceptsRequests ? (
                  <span className="inline-flex flex-none items-center gap-1.5 rounded-full bg-surface-hover px-3 py-1.5 text-xs font-medium text-muted">
                    <LockIcon size={12} />
                    {userSearch.notAcceptingRequests}
                  </span>
                ) : (
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={busyUserId !== null}
                    onClick={() => void handleAddAndLink(hit)}
                    className="min-h-9 flex-none px-3 text-xs"
                  >
                    {isBusy ? <Spinner size={14} /> : null}
                    {userSearch.addAndLink}
                  </Button>
                )}
              </li>
            )
          })}
        </ul>
      )}

      <p className="m-0 rounded-2xl bg-canvas px-3.5 py-2.5 text-xs text-muted">
        {userSearch.footnote}
      </p>
    </div>
  )
}
