'use client'

import { useId } from 'react'
import { Button } from '@/components/atoms/Button'
import { GlobeIcon } from '@/components/atoms/icons'
import { Switch } from '@/components/atoms/Switch'
import { InlineAlert } from '@/components/molecules/InlineAlert'
import { PublicLinkActivePanel } from '@/features/memories/components/PublicLinkActivePanel'
import { PublicLinkConfirmDialogs } from '@/features/memories/components/PublicLinkConfirmDialogs'
import { PublicLinkPrintModal } from '@/features/memories/components/PublicLinkPrintModal'
import { memoriesCopy } from '@/features/memories/copy'
import { usePublicLink } from '@/features/memories/hooks/usePublicLink'

type PublicLinkSectionProps = {
  open: boolean
  memoryId: string
  memoryTitle: string
  canShare?: boolean
  ownerName?: string | null
  memoryDateLabel?: string | null
  memoryPlace?: string | null
}

export function PublicLinkSection({
  open,
  memoryId,
  memoryTitle,
  canShare = true,
  ownerName = null,
  memoryDateLabel = null,
  memoryPlace = null,
}: PublicLinkSectionProps) {
  const switchLabelId = useId()
  const { state, dispatch, reload, runMutation } = usePublicLink({
    open,
    memoryId,
    canShare,
  })
  const { publicLink } = memoriesCopy.share

  if (!canShare) {
    return null
  }

  const isActive = state.link !== null
  const isBusy = state.loading || state.pendingAction !== null

  return (
    <section className="flex flex-col gap-2.5 border-t border-divider-soft pt-4">
      {state.loadError !== null ? (
        <div className="flex flex-col gap-2">
          <InlineAlert>{state.loadError}</InlineAlert>
          <div className="flex justify-end">
            <Button variant="secondary" size="sm" onClick={() => void reload()}>
              {publicLink.retry}
            </Button>
          </div>
        </div>
      ) : null}

      <div
        className={`flex flex-col gap-4 rounded-2xl border p-4 transition-colors ${
          isActive ? 'border-primary bg-surface' : 'border-line-soft bg-canvas/70'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-2.5">
            <span
              className={`mt-0.5 inline-flex size-8 flex-none items-center justify-center rounded-full ${
                isActive ? 'bg-primary-soft text-primary' : 'bg-surface text-muted'
              }`}
            >
              <GlobeIcon size={17} />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p id={switchLabelId} className="m-0 text-sm font-semibold text-ink">
                  {publicLink.title}
                </p>
                {isActive ? (
                  <span className="inline-flex items-center rounded-full bg-success-soft px-2.5 py-0.5 text-[11px] font-semibold text-success">
                    {publicLink.activeBadge}
                  </span>
                ) : null}
              </div>
              <p className="m-0 mt-0.5 text-xs leading-relaxed text-muted">
                {isActive ? publicLink.onDescription : publicLink.offDescription}
              </p>
            </div>
          </div>

          <Switch
            checked={isActive}
            disabled={isBusy || state.loadError !== null}
            aria-labelledby={switchLabelId}
            onCheckedChange={(nextChecked) => {
              dispatch({ type: 'open_modal', modal: nextChecked ? 'enable' : 'disable' })
            }}
          />
        </div>

        {state.link !== null ? (
          <PublicLinkActivePanel
            url={state.link.url}
            qrDataUrl={state.qrDataUrl}
            memoryTitle={memoryTitle}
            onPrint={() => dispatch({ type: 'open_modal', modal: 'print' })}
            onRotate={() => dispatch({ type: 'open_modal', modal: 'rotate' })}
            onDisable={() => dispatch({ type: 'open_modal', modal: 'disable' })}
          />
        ) : null}
      </div>

      {isActive ? (
        <p className="m-0 text-xs leading-relaxed text-muted">{publicLink.independentNote}</p>
      ) : null}

      <PublicLinkConfirmDialogs
        modal={state.modal}
        pendingAction={state.pendingAction}
        ownerName={ownerName}
        onClose={() => dispatch({ type: 'close_modal' })}
        onConfirmEnable={() => void runMutation('enable')}
        onConfirmDisable={() => void runMutation('disable')}
        onConfirmRotate={() => void runMutation('rotate')}
      />

      {state.link !== null ? (
        <PublicLinkPrintModal
          open={state.modal === 'print'}
          memoryTitle={memoryTitle}
          memoryDateLabel={memoryDateLabel}
          memoryPlace={memoryPlace}
          ownerName={ownerName}
          url={state.link.url}
          qrDataUrl={state.qrDataUrl}
          onClose={() => dispatch({ type: 'close_modal' })}
        />
      ) : null}
    </section>
  )
}
