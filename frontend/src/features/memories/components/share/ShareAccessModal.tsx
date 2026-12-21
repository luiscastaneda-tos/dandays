'use client'

import { useEffect, useReducer, useState } from 'react'
import { Avatar } from '@/components/atoms/Avatar'
import { avatarToneFor } from '@/components/atoms/avatar-tone'
import { Button } from '@/components/atoms/Button'
import { IconButton } from '@/components/atoms/IconButton'
import { CloseIcon, LockIcon, PlusIcon, UsersIcon } from '@/components/atoms/icons'
import { Select } from '@/components/atoms/Select'
import { Switch } from '@/components/atoms/Switch'
import { UnstyledButton } from '@/components/atoms/UnstyledButton'
import { ConfirmDialog } from '@/components/molecules/ConfirmDialog'
import { InlineAlert } from '@/components/molecules/InlineAlert'
import { Modal } from '@/components/molecules/Modal'
import { SearchInput } from '@/components/molecules/SearchInput'
import { initialsOf } from '@/lib/initials'
import { memoriesCopy } from '@/features/memories/copy'
import { PublicLinkSection } from '@/features/memories/components/PublicLinkSection'
import {
  INITIAL_SHARE_ACCESS_STATE,
  shareAccessReducer,
} from '@/features/memories/hooks/shareAccess.reducer'
import {
  getFolderAccessAction,
  getMemoryAccessAction,
  searchShareTargetsAction,
  updateFolderAccessAction,
  updateMemoryAccessAction,
} from '@/features/memories/social-actions'
import type { GrantTargetItem, ShareCandidate } from '@/features/memories/types'
import { useToast } from '@/providers/ToastProvider'

type ShareAccessModalProps =
  | {
      open: boolean
      resourceType: 'folder'
      folderId: string
      resourceTitle: string
      onClose: () => void
      onSaved: () => void
    }
  | {
      open: boolean
      resourceType: 'memory'
      memoryId: string
      folderId: string
      resourceTitle: string
      canShare?: boolean
      ownerName?: string | null
      memoryDateLabel?: string | null
      memoryPlace?: string | null
      onClose: () => void
      onSaved: () => void
    }

function TargetIdentity({ target }: { target: GrantTargetItem }) {
  const { share } = memoriesCopy
  if (target.type === 'tag') {
    return (
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="inline-flex size-8 flex-none items-center justify-center rounded-full bg-primary-soft text-primary">
          <UsersIcon size={15} />
        </span>
        <div className="min-w-0">
          <p className="m-0 truncate text-sm font-medium text-ink">#{target.name}</p>
          <p className="m-0 truncate text-xs text-muted">{share.tagBadge(target.personCount)}</p>
        </div>
      </div>
    )
  }
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <Avatar
        src={target.avatarUrl}
        alt={target.displayName}
        initials={initialsOf(target.displayName)}
        tone={avatarToneFor(target.id)}
        size="xs"
      />
      <div className="min-w-0">
        <p className="m-0 truncate text-sm font-medium text-ink">{target.displayName}</p>
        {!target.linked ? (
          <p className="m-0 truncate text-[11px] text-warning">{share.unlinkedNote}</p>
        ) : null}
      </div>
    </div>
  )
}

export function ShareAccessModal(props: ShareAccessModalProps) {
  const { open, resourceType, resourceTitle, onClose, onSaved } = props
  const toast = useToast()
  const { folderDialogs, share, toasts } = memoriesCopy
  const [state, dispatch] = useReducer(shareAccessReducer, INITIAL_SHARE_ACCESS_STATE)
  const [searchQuery, setSearchQuery] = useState('')
  const [candidates, setCandidates] = useState<ShareCandidate[]>([])

  const resourceId = resourceType === 'folder' ? props.folderId : props.memoryId

  useEffect(() => {
    if (!open) {
      return
    }
    let cancelled = false
    dispatch({ type: 'load_start' })
    const loader =
      resourceType === 'folder'
        ? getFolderAccessAction(resourceId).then((res) =>
            res.ok
              ? {
                  ok: true as const,
                  inheritsAccess: res.data.inheritsAccess,
                  parent: res.data.parent,
                  direct: res.data.direct,
                  inherited: res.data.inherited,
                }
              : { ok: false as const, message: res.error.message },
          )
        : getMemoryAccessAction(resourceId).then((res) =>
            res.ok
              ? {
                  ok: true as const,
                  inheritsAccess: true,
                  parent: res.data.parent,
                  direct: res.data.direct,
                  inherited: res.data.inherited,
                }
              : { ok: false as const, message: res.error.message },
          )

    void loader.then((result) => {
      if (cancelled) {
        return
      }
      if (!result.ok) {
        dispatch({ type: 'load_error', message: result.message })
        return
      }
      dispatch({
        type: 'load_success',
        inheritsAccess: result.inheritsAccess,
        parent: result.parent,
        direct: result.direct,
        inherited: result.inherited,
      })
    })
    return () => {
      cancelled = true
    }
  }, [open, resourceId, resourceType])

  useEffect(() => {
    if (!open) {
      return
    }
    let cancelled = false
    const timer = window.setTimeout(() => {
      void searchShareTargetsAction(searchQuery).then((res) => {
        if (!cancelled && res.ok) {
          setCandidates(res.data)
        }
      })
    }, 220)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [open, searchQuery])

  function handleRequestClose() {
    if (state.dirty) {
      dispatch({ type: 'set_confirm_discard', open: true })
      return
    }
    onClose()
  }

  async function handleSave() {
    dispatch({ type: 'save_start' })
    if (props.resourceType === 'folder') {
      const grants = state.direct.map((entry) =>
        entry.target.type === 'person' ? { personId: entry.target.id } : { tagId: entry.target.id },
      )
      const res = await updateFolderAccessAction(props.folderId, {
        inheritsAccess: state.inheritsAccess,
        grants,
      })
      if (!res.ok) {
        dispatch({ type: 'save_error', message: res.error.message })
        return
      }
    } else {
      const grants = state.direct.map((entry) =>
        entry.target.type === 'person'
          ? { personId: entry.target.id, level: entry.level }
          : { tagId: entry.target.id, level: 'comment' as const },
      )
      const res = await updateMemoryAccessAction(props.memoryId, props.folderId, grants)
      if (!res.ok) {
        dispatch({ type: 'save_error', message: res.error.message })
        return
      }
    }
    dispatch({ type: 'save_done' })
    toast.success(toasts.shareSaved)
    onSaved()
    onClose()
  }

  const directKeys = new Set(state.direct.map((entry) => `${entry.target.type}:${entry.target.id}`))
  const filteredCandidates = candidates.filter(
    (candidate) => !directKeys.has(`${candidate.type}:${candidate.id}`),
  )
  const contributors = state.direct
    .filter((entry) => entry.target.type === 'person' && entry.level === 'contribute')
    .map((entry) => (entry.target.type === 'person' ? entry.target.displayName : ''))

  return (
    <>
      <Modal
        open={open}
        title={
          resourceType === 'folder'
            ? share.folderTitle(resourceTitle)
            : share.memoryTitle(resourceTitle)
        }
        closeLabel={folderDialogs.close}
        onClose={handleRequestClose}
        busy={state.saving}
        size="md"
      >
        <div className="flex flex-col gap-4">
          {state.error !== null ? <InlineAlert>{state.error}</InlineAlert> : null}

          {state.loading ? (
            <div className="flex flex-col gap-3 py-2">
              {[0, 1, 2].map((index) => (
                <div key={index} className="h-12 animate-pulse rounded-2xl bg-canvas" />
              ))}
            </div>
          ) : (
            <>
              <div className="flex flex-col gap-2">
                <SearchInput
                  size="sm"
                  value={searchQuery}
                  placeholder={share.searchPlaceholder}
                  onChange={(event) => setSearchQuery(event.target.value)}
                />
                {searchQuery.trim() !== '' ? (
                  <div className="flex max-h-40 flex-col gap-1 overflow-y-auto rounded-2xl border border-line-soft bg-canvas/70 p-2">
                    {filteredCandidates.length === 0 ? (
                      <p className="m-0 py-2 text-center text-xs text-muted">{share.searchEmpty}</p>
                    ) : (
                      filteredCandidates.map((candidate) => (
                        <UnstyledButton
                          key={`${candidate.type}:${candidate.id}`}
                          onClick={() => {
                            dispatch({ type: 'add_candidate', candidate })
                            setSearchQuery('')
                          }}
                          className="flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-surface"
                        >
                          <TargetIdentity target={candidate} />
                          <PlusIcon size={15} className="flex-none text-primary" />
                        </UnstyledButton>
                      ))
                    )}
                  </div>
                ) : null}
              </div>

              {resourceType === 'folder' && state.parent !== null ? (
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-line-soft bg-canvas/55 px-3.5 py-3">
                  <div className="min-w-0">
                    <p id="share-inherit-label" className="m-0 text-sm font-medium text-ink">
                      {share.inheritToggleTitle(state.parent.name)}
                    </p>
                    <p className="m-0 text-xs text-muted">{share.inheritToggleHint}</p>
                  </div>
                  <Switch
                    checked={state.inheritsAccess}
                    aria-labelledby="share-inherit-label"
                    onCheckedChange={(value) => dispatch({ type: 'set_inherits', value })}
                  />
                </div>
              ) : null}

              <div className="flex flex-col gap-2">
                <h3 className="m-0 text-xs font-semibold tracking-[0.04em] text-muted uppercase">
                  {share.directHeading}
                </h3>

                {state.direct.length === 0 ? (
                  <p className="m-0 rounded-2xl border border-dashed border-line-soft px-3.5 py-4 text-center text-xs text-muted">
                    {share.directEmpty}
                  </p>
                ) : (
                  <ul className="m-0 flex max-h-52 list-none flex-col gap-2 overflow-y-auto p-0 pr-1">
                    {state.direct.map((entry) => {
                      const labelName =
                        entry.target.type === 'person'
                          ? entry.target.displayName
                          : `#${entry.target.name}`
                      return (
                        <li
                          key={`${entry.target.type}:${entry.target.id}`}
                          className="flex items-center justify-between gap-2 rounded-2xl border border-line-soft bg-surface px-3 py-2"
                        >
                          <TargetIdentity target={entry.target} />
                          <div className="flex flex-none items-center gap-1.5">
                            {resourceType === 'memory' && entry.target.type === 'person' ? (
                              <Select
                                size="sm"
                                shape="pill"
                                aria-label={labelName}
                                value={entry.level}
                                onChange={(event) =>
                                  dispatch({
                                    type: 'set_level',
                                    personId: entry.target.id,
                                    level:
                                      event.target.value === 'contribute'
                                        ? 'contribute'
                                        : 'comment',
                                  })
                                }
                                className="h-8 px-2.5 text-xs"
                              >
                                <option value="comment">{share.levelComment}</option>
                                <option value="contribute">{share.levelContribute}</option>
                              </Select>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-canvas px-2.5 py-1 text-[11px] font-medium text-ink-soft">
                                <LockIcon size={11} />
                                {share.levelComment}
                              </span>
                            )}
                            <IconButton
                              size="sm"
                              aria-label={share.removeAccess(labelName)}
                              onClick={() =>
                                dispatch({
                                  type: 'remove_direct',
                                  targetType: entry.target.type,
                                  targetId: entry.target.id,
                                })
                              }
                            >
                              <CloseIcon size={14} />
                            </IconButton>
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>

              {state.inherited.length > 0 && state.inheritsAccess ? (
                <div className="flex flex-col gap-2 rounded-2xl border border-line-soft bg-canvas/50 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-ink-soft">
                      {state.parent !== null && resourceType === 'folder'
                        ? share.inheritedHeading(state.parent.name)
                        : share.inheritedSummary(state.inherited.length)}
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => dispatch({ type: 'toggle_inherited' })}
                      className="min-h-0 px-2 py-0.5 text-xs"
                    >
                      {state.showInherited ? share.hideInherited : share.showInherited}
                    </Button>
                  </div>
                  {state.showInherited ? (
                    <ul className="m-0 flex list-none flex-col gap-1.5 p-0 opacity-80">
                      {state.inherited.map((entry, index) => (
                        <li
                          key={`${entry.fromFolder.id}:${entry.target.type}:${entry.target.id}:${String(index)}`}
                          className="flex items-center justify-between gap-2 py-1"
                        >
                          <TargetIdentity target={entry.target} />
                          <span className="text-[11px] text-muted">{entry.fromFolder.name}</span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ) : null}

              {resourceType === 'folder' ? (
                <p className="m-0 rounded-2xl bg-avatar-sky/45 px-3.5 py-2.5 text-xs leading-relaxed text-avatar-sky-ink">
                  {share.folderLevelNote}
                </p>
              ) : contributors.length > 0 ? (
                <p className="m-0 rounded-2xl bg-warning-soft px-3.5 py-2.5 text-xs leading-relaxed text-warning">
                  {share.collabStorageWarning(contributors)}
                </p>
              ) : null}

              <div className="flex items-center justify-between gap-3 border-t border-divider-soft pt-3">
                <span className="text-xs text-muted">{share.notifyFooter}</span>
                <Button size="sm" loading={state.saving} onClick={() => void handleSave()}>
                  {share.save}
                </Button>
              </div>
            </>
          )}

          {props.resourceType === 'memory' && props.canShare !== false ? (
            <PublicLinkSection
              open={open}
              memoryId={props.memoryId}
              memoryTitle={resourceTitle}
              canShare={props.canShare ?? true}
              ownerName={props.ownerName}
              memoryDateLabel={props.memoryDateLabel}
              memoryPlace={props.memoryPlace}
            />
          ) : null}
        </div>
      </Modal>

      <ConfirmDialog
        open={state.confirmDiscard}
        title={share.discardTitle}
        description={share.discardDescription}
        confirmLabel={share.discardConfirm}
        cancelLabel={share.discardKeep}
        closeLabel={folderDialogs.close}
        onConfirm={() => {
          dispatch({ type: 'set_confirm_discard', open: false })
          onClose()
        }}
        onClose={() => dispatch({ type: 'set_confirm_discard', open: false })}
      />
    </>
  )
}
