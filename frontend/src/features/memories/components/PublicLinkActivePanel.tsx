'use client'

import Image from 'next/image'
import { useId, useState } from 'react'
import { Button } from '@/components/atoms/Button'
import {
  CopyIcon,
  DownloadIcon,
  LockIcon,
  PrinterIcon,
  RefreshIcon,
  ShareIcon,
} from '@/components/atoms/icons'
import { Input } from '@/components/atoms/Input'
import { UnstyledButton } from '@/components/atoms/UnstyledButton'
import {
  downloadPublicLinkQrImage,
  formatPublicLinkDisplayUrl,
} from '@/features/memories/components/publicLinkQr'
import { memoriesCopy } from '@/features/memories/copy'
import { useToast } from '@/providers/ToastProvider'

type PublicLinkActivePanelProps = {
  url: string
  qrDataUrl: string | null
  memoryTitle: string
  onPrint: () => void
  onRotate: () => void
  onDisable: () => void
}

async function copyTextToClipboard(text: string): Promise<boolean> {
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

export function PublicLinkActivePanel({
  url,
  qrDataUrl,
  memoryTitle,
  onPrint,
  onRotate,
  onDisable,
}: PublicLinkActivePanelProps) {
  const toast = useToast()
  const [downloading, setDownloading] = useState(false)
  const permissionsHeadingId = useId()
  const contributeNoteId = useId()
  const { publicLink } = memoriesCopy.share

  async function handleCopyLink() {
    const copied = await copyTextToClipboard(url)
    if (copied) {
      toast.success(publicLink.copiedToast)
      return
    }
    toast.error(publicLink.copyFailedToast)
  }

  async function handleNativeShare() {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: memoryTitle, url })
        return
      } catch (error: unknown) {
        if (error instanceof DOMException && error.name === 'AbortError') {
          return
        }
      }
    }
    await handleCopyLink()
  }

  async function handleDownloadQr() {
    setDownloading(true)
    try {
      await downloadPublicLinkQrImage({ url, memoryTitle })
    } catch {
      toast.error(publicLink.updateError)
    } finally {
      setDownloading(false)
    }
  }

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
        <div className="flex flex-col items-center gap-2 rounded-2xl bg-canvas p-4 sm:bg-transparent sm:p-0">
          <div className="size-[200px] overflow-hidden rounded-xl border border-line-soft bg-surface p-2 sm:size-[168px]">
            {qrDataUrl !== null ? (
              <Image
                src={qrDataUrl}
                alt={publicLink.qrAriaLabel}
                role="img"
                aria-label={publicLink.qrAriaLabel}
                width={200}
                height={200}
                unoptimized
                className="h-full w-full object-contain"
              />
            ) : (
              <div
                role="img"
                aria-label={publicLink.qrAriaLabel}
                className="h-full w-full animate-pulse rounded-lg bg-canvas"
              />
            )}
          </div>
          <p className="m-0 text-center text-xs text-muted sm:hidden">
            {publicLink.mobileScanHint}
          </p>
        </div>

        <div className="hidden flex-1 flex-col gap-3 sm:flex">
          <p className="m-0 text-xs leading-relaxed text-ink-soft">{publicLink.desktopQrHint}</p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              loading={downloading}
              onClick={() => void handleDownloadQr()}
            >
              <DownloadIcon size={15} />
              {publicLink.downloadImage}
            </Button>
            <Button variant="secondary" size="sm" onClick={onPrint}>
              <PrinterIcon size={15} />
              {publicLink.print}
            </Button>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 rounded-xl border border-line bg-canvas px-3 py-1.5">
        <LockIcon size={14} className="flex-none text-muted" />
        <Input
          type="url"
          variant="plain"
          readOnly
          aria-label={publicLink.urlAriaLabel}
          value={formatPublicLinkDisplayUrl(url)}
          className="min-w-0 flex-1 truncate text-xs font-medium text-ink-soft"
        />
        <Button variant="secondary" size="sm" onClick={() => void handleCopyLink()}>
          <CopyIcon size={14} />
          {publicLink.copyLink}
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:hidden">
        <Button variant="secondary" size="sm" onClick={() => void handleNativeShare()}>
          <ShareIcon size={15} />
          {publicLink.share}
        </Button>
        <Button
          variant="secondary"
          size="sm"
          loading={downloading}
          onClick={() => void handleDownloadQr()}
        >
          <DownloadIcon size={15} />
          {publicLink.downloadQr}
        </Button>
      </div>

      <div className="flex flex-col gap-2">
        <p
          id={permissionsHeadingId}
          className="m-0 text-xs font-semibold tracking-[0.04em] text-muted uppercase"
        >
          {publicLink.permissionsHeading}
        </p>

        <div
          role="radiogroup"
          aria-labelledby={permissionsHeadingId}
          className="flex flex-col gap-2"
        >
          <UnstyledButton
            role="radio"
            aria-checked="true"
            className="flex w-full items-start gap-2.5 rounded-xl border border-primary bg-primary-soft/35 p-3 text-left"
          >
            <span
              aria-hidden="true"
              className="mt-0.5 flex size-4 flex-none items-center justify-center rounded-full border-2 border-primary"
            >
              <span className="size-2 rounded-full bg-primary" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="m-0 text-sm font-medium text-ink">{publicLink.viewOnlyTitle}</p>
              <p className="m-0 mt-0.5 text-xs leading-relaxed text-ink-soft">
                {publicLink.viewOnlyDescription}
              </p>
            </div>
          </UnstyledButton>

          <UnstyledButton
            role="radio"
            aria-checked="false"
            aria-disabled="true"
            aria-describedby={contributeNoteId}
            onClick={() => {}}
            className="flex w-full cursor-not-allowed items-start gap-2.5 rounded-xl border border-line-soft bg-canvas/60 p-3 text-left opacity-75"
          >
            <span
              aria-hidden="true"
              className="mt-0.5 size-4 flex-none rounded-full border-2 border-line bg-surface"
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-medium text-ink">{publicLink.contributeTitle}</span>
                <span className="inline-flex items-center rounded-full bg-canvas px-2 py-0.5 text-[11px] font-medium text-muted">
                  {publicLink.comingSoonBadge}
                </span>
              </div>
              <p id={contributeNoteId} className="m-0 mt-0.5 text-xs leading-relaxed text-muted">
                {publicLink.contributeDescription}
              </p>
            </div>
          </UnstyledButton>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-divider-soft pt-3">
        <Button variant="ghost" size="sm" onClick={onRotate}>
          <RefreshIcon size={14} />
          {publicLink.rotateAction}
        </Button>
        <Button variant="danger-ghost" size="sm" onClick={onDisable}>
          {publicLink.disableAction}
        </Button>
      </div>
    </>
  )
}
