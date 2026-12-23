'use client'

import { Button } from '@/components/atoms/Button'
import { CopyIcon, GlobeIcon, LockIcon } from '@/components/atoms/icons'
import { InlineAlert } from '@/components/molecules/InlineAlert'
import { Modal } from '@/components/molecules/Modal'
import { routes } from '@/lib/routes'
import { PublicLinkActivePanel } from '@/features/memories/components/PublicLinkActivePanel'
import { PublicLinkConfirmDialogs } from '@/features/memories/components/PublicLinkConfirmDialogs'
import { PublicLinkPrintModal } from '@/features/memories/components/PublicLinkPrintModal'
import { memoriesCopy } from '@/features/memories/copy'
import { usePublicLink } from '@/features/memories/hooks/usePublicLink'
import type { MemoryDetailAccessSummary } from '@/features/memories/types'
import { useToast } from '@/providers/ToastProvider'

type MemoryShareLinkModalProps = {
  open: boolean
  memoryId: string
  memoryTitle: string
  canShare?: boolean
  access: MemoryDetailAccessSummary | null
  ownerName?: string | null
  memoryDateLabel?: string | null
  memoryPlace?: string | null
  onOpenPrivacy: () => void
  onLinkChanged?: () => void
  onClose: () => void
}

async function copyText(text: string): Promise<boolean> {
  if (typeof navigator === 'undefined' || navigator.clipboard?.writeText === undefined) {
    return false
  }
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

export function MemoryShareLinkModal({
  open,
  memoryId,
  memoryTitle,
  canShare = true,
  access,
  ownerName = null,
  memoryDateLabel = null,
  memoryPlace = null,
  onOpenPrivacy,
  onLinkChanged,
  onClose,
}: MemoryShareLinkModalProps) {
  const toast = useToast()
  const { folderDialogs, privacy, privacyModal, share } = memoriesCopy
  const { memoryShareModal, publicLink } = share
  const { state, dispatch, reload, runMutation } = usePublicLink({
    open,
    memoryId,
    canShare,
    onMutated: onLinkChanged,
  })

  if (!canShare) {
    return null
  }

  const isOnlyMe =
    access !== null &&
    access.viewMode === 'only_me' &&
    access.uploadMode === 'only_me' &&
    access.peopleCount === 0

  const baseModeLabel = access !== null ? privacyModal.modeLabels[access.viewMode] : null

  const viewersSummary =
    access === null
      ? privacy.private
      : access.viewMode === 'contacts'
        ? privacyModal.modeLabels.contacts
        : access.peopleCount > 0
          ? privacy.viewersInline(
              access.preview.map((person) => person.displayName),
              access.peopleCount,
            )
          : privacy.private

  async function handleCopyFamilyLink() {
    const path = routes.memoryDetail(memoryId)
    const fullUrl =
      typeof window !== 'undefined' && window.location.origin !== ''
        ? `${window.location.origin}${path}`
        : path
    const copied = await copyText(fullUrl)
    if (copied) {
      toast.success(publicLink.copiedToast)
      return
    }
    toast.error(publicLink.copyFailedToast)
  }

  return (
    <>
      <Modal
        open={open}
        title={memoryShareModal.title(memoryTitle)}
        closeLabel={folderDialogs.close}
        onClose={onClose}
        busy={state.pendingAction !== null}
        size="md"
      >
        <div className="flex flex-col gap-4">
          {state.loadError !== null ? (
            <div className="flex flex-col gap-2">
              <InlineAlert>{state.loadError}</InlineAlert>
              <div className="flex justify-end">
                <Button variant="secondary" size="sm" onClick={() => void reload()}>
                  {publicLink.retry}
                </Button>
              </div>
            </div>
          ) : state.loading ? (
            <div className="flex flex-col gap-3 py-2">
              {[0, 1, 2].map((index) => (
                <div key={index} className="h-14 animate-pulse rounded-2xl bg-canvas" />
              ))}
            </div>
          ) : state.link !== null ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-success-soft px-3 py-1 text-xs font-semibold text-success">
                  <GlobeIcon size={14} />
                  {memoryShareModal.activePill}
                </span>
              </div>

              <div className="flex flex-col gap-4 rounded-2xl border border-primary bg-surface p-4">
                <PublicLinkActivePanel
                  url={state.link.url}
                  qrDataUrl={state.qrDataUrl}
                  memoryTitle={memoryTitle}
                  onPrint={() => dispatch({ type: 'open_modal', modal: 'print' })}
                  onRotate={() => dispatch({ type: 'open_modal', modal: 'rotate' })}
                  onDisable={() => dispatch({ type: 'open_modal', modal: 'disable' })}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-divider-soft pt-3">
                <span className="text-xs text-muted">{memoryShareModal.privacyHint}</span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    onClose()
                    onOpenPrivacy()
                  }}
                >
                  {memoryShareModal.openPrivacy}
                </Button>
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-col gap-4 rounded-2xl border border-line-soft bg-canvas/65 p-4">
                <div className="flex items-start gap-3">
                  <span className="inline-flex size-9 flex-none items-center justify-center rounded-full bg-surface text-muted">
                    <LockIcon size={17} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="m-0 text-sm font-semibold text-ink">
                      {memoryShareModal.notPublicTitle}
                    </p>
                    <p
                      className={`m-0 mt-1 text-xs leading-relaxed ${
                        isOnlyMe ? 'text-warning' : 'text-ink-soft'
                      }`}
                    >
                      {isOnlyMe
                        ? memoryShareModal.notPublicOnlyMeWarning
                        : memoryShareModal.notPublicViewers(viewersSummary)}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    onClick={() => dispatch({ type: 'open_modal', modal: 'enable' })}
                  >
                    <GlobeIcon size={15} />
                    {memoryShareModal.makePublic}
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      onClose()
                      onOpenPrivacy()
                    }}
                  >
                    {memoryShareModal.openPrivacy}
                  </Button>
                </div>
              </div>

              {access?.viewMode !== 'only_me' ? (
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-line-soft bg-surface px-4 py-3">
                  <div className="min-w-0">
                    <p className="m-0 text-sm font-medium text-ink">
                      {memoryShareModal.familyLinkTitle}
                    </p>
                    <p className="m-0 text-xs text-muted">
                      {memoryShareModal.familyLinkDescription}
                    </p>
                  </div>
                  <Button variant="secondary" size="sm" onClick={() => void handleCopyFamilyLink()}>
                    <CopyIcon size={14} />
                    {memoryShareModal.copy}
                  </Button>
                </div>
              ) : null}
            </>
          )}
        </div>
      </Modal>

      <PublicLinkConfirmDialogs
        modal={state.modal}
        pendingAction={state.pendingAction}
        ownerName={ownerName}
        disableExtraNote={
          baseModeLabel !== null ? memoryShareModal.disableConfirmExtra(baseModeLabel) : null
        }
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
    </>
  )
}
