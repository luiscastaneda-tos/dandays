'use client'

import { Button } from '@/components/atoms/Button'
import { AlertIcon, CheckIcon, MicIcon, PhotoIcon, VideoIcon } from '@/components/atoms/icons'
import { ButtonLink } from '@/components/atoms/Link'
import { Spinner } from '@/components/atoms/Spinner'
import { InlineAlert } from '@/components/molecules/InlineAlert'
import { TextField } from '@/components/molecules/TextField'
import { formatStorageBytes } from '@/lib/format-bytes'
import { routes } from '@/lib/routes'
import { memoriesCopy } from '@/features/memories/copy'
import type {
  UploadQueueItem,
  UploadQueueState,
} from '@/features/memories/hooks/mediaUploadQueue.reducer'
import { useProfile } from '@/providers/ProfileProvider'

type MediaUploadPanelProps = {
  state: UploadQueueState
  counts: { total: number; done: number; pending: number; failed: number }
  hasPending: boolean
  primaryActionLabel: string
  onCommentChange: (value: string) => void
  onRetryItem: (localId: string) => void
  onContinueLater: () => void
  onPrimaryAction: () => void
}

function FileKindIcon({ kind }: { kind: UploadQueueItem['kind'] }) {
  if (kind === 'video') {
    return <VideoIcon size={16} className="text-primary" />
  }
  if (kind === 'audio') {
    return <MicIcon size={16} className="text-primary" />
  }
  return <PhotoIcon size={16} className="text-primary" />
}

export function MediaUploadPanel({
  state,
  counts,
  hasPending,
  primaryActionLabel,
  onCommentChange,
  onRetryItem,
  onContinueLater,
  onPrimaryAction,
}: MediaUploadPanelProps) {
  const profile = useProfile()
  const { upload } = memoriesCopy
  const usedBytes = profile.account.storage.usedBytes
  const limitBytes = profile.account.storage.limitBytes
  const percent = limitBytes > 0 ? Math.min(100, Math.round((usedBytes / limitBytes) * 100)) : 0

  if (state.phase === 'quota_exceeded' && state.quotaError !== null) {
    return (
      <div className="flex flex-col gap-5">
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-warning/25 bg-warning-soft/70 p-6 text-center">
          <div className="flex size-11 items-center justify-center rounded-full bg-warning-soft text-warning">
            <AlertIcon size={20} />
          </div>
          <h3 className="m-0 font-serif text-2xl font-medium text-ink">{upload.noSpaceTitle}</h3>
          <p className="m-0 max-w-sm text-sm leading-relaxed text-ink-soft">
            {upload.noSpaceDescription(state.quotaError.usedBytes, state.quotaError.limitBytes)}
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-1">
            <ButtonLink href={routes.accountPlans} size="sm">
              {upload.upgradePlan}
            </ButtonLink>
            <ButtonLink href={routes.accountBilling} variant="secondary" size="sm">
              {upload.viewStorage}
            </ButtonLink>
          </div>
        </div>
        <div className="flex justify-end">
          <Button variant="secondary" size="sm" onClick={onPrimaryAction}>
            {primaryActionLabel}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      {state.batchError !== null ? <InlineAlert>{state.batchError}</InlineAlert> : null}

      <ul className="m-0 flex max-h-[290px] list-none flex-col gap-2 overflow-y-auto p-0 pr-1">
        {state.items.map((item) => (
          <li
            key={item.localId}
            aria-live="polite"
            className="flex items-center gap-3 rounded-2xl border border-line-soft bg-canvas/55 px-3 py-2.5"
          >
            <div className="flex size-9 flex-none items-center justify-center rounded-xl bg-primary-soft">
              <FileKindIcon kind={item.kind} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="m-0 truncate text-sm font-medium text-ink">{item.name}</p>
              <p className="m-0 text-xs text-muted">
                {formatStorageBytes(item.sizeBytes)}
                {item.error !== null ? ` · ${item.error}` : ''}
              </p>
            </div>
            <div className="flex flex-none items-center gap-2">
              {item.status === 'done' ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2.5 py-1 text-xs font-medium text-success">
                  <CheckIcon size={13} />
                  {upload.statusDone}
                </span>
              ) : item.status === 'uploading' ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-primary">
                  <Spinner size={14} />
                  {upload.statusUploading}
                </span>
              ) : item.status === 'waiting' ? (
                <span className="text-xs text-muted">{upload.statusWaiting}</span>
              ) : item.status === 'error' ? (
                <Button variant="ghost" size="sm" onClick={() => onRetryItem(item.localId)}>
                  {upload.retry}
                </Button>
              ) : (
                <span className="text-xs font-medium text-danger">{upload.statusError}</span>
              )}
            </div>
          </li>
        ))}
      </ul>

      {state.items.length > 0 ? (
        <TextField
          id="upload-batch-comment"
          label={upload.commentLabel}
          placeholder={upload.commentPlaceholder}
          size="sm"
          maxLength={2000}
          value={state.comment}
          disabled={state.cancelling}
          onChange={(event) => onCommentChange(event.target.value)}
        />
      ) : null}

      {limitBytes > 0 ? (
        <div className="flex flex-col gap-1.5 rounded-2xl border border-line-soft bg-surface p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-ink">{upload.yourStorage}</span>
            <span className="text-muted">
              {upload.storageUsage(formatStorageBytes(usedBytes), formatStorageBytes(limitBytes))}
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-canvas">
            <div
              className="h-full rounded-full bg-primary transition-[width]"
              style={{ width: `${String(percent)}%` }}
            />
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <span className="text-xs font-medium text-muted">
          {upload.progressSummary(counts.done, counts.total)}
        </span>
        <div className="flex items-center gap-2">
          {hasPending ? (
            <Button variant="secondary" size="sm" onClick={onContinueLater}>
              {upload.continueLater}
            </Button>
          ) : null}
          <Button size="sm" disabled={state.cancelling} onClick={onPrimaryAction}>
            {primaryActionLabel}
          </Button>
        </div>
      </div>
    </div>
  )
}
