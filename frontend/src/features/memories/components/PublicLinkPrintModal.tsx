'use client'

import Image from 'next/image'
import { createPortal } from 'react-dom'
import { BrandLogo } from '@/components/atoms/BrandLogo'
import { Button } from '@/components/atoms/Button'
import { Modal } from '@/components/molecules/Modal'
import { brandAssets } from '@/lib/brand'
import { formatPublicLinkDisplayUrl } from '@/features/memories/components/publicLinkQr'
import { PrinterIcon } from '@/components/atoms/icons'
import { memoriesCopy } from '@/features/memories/copy'

type PublicLinkPrintModalProps = {
  open: boolean
  memoryTitle: string
  memoryDateLabel?: string | null
  memoryPlace?: string | null
  ownerName?: string | null
  url: string
  qrDataUrl: string | null
  onClose: () => void
}

const PRINT_STYLES = `
@media print {
  @page {
    size: letter;
    margin: 1.5cm;
  }
  body > *:not([data-public-link-print-sheet]) {
    display: none !important;
  }
  [data-public-link-print-sheet] {
    display: flex !important;
    min-height: 100vh !important;
    width: 100% !important;
    align-items: center !important;
    justify-content: center !important;
    background: #ffffff !important;
    color: #2c2233 !important;
  }
}
`

function PrintSheetContent({
  memoryTitle,
  metaLine,
  shortUrl,
  sharedByLine,
  qrDataUrl,
  qrSizeClass,
  isPrintOnly,
}: {
  memoryTitle: string
  metaLine: string | null
  shortUrl: string
  sharedByLine: string
  qrDataUrl: string | null
  qrSizeClass: string
  isPrintOnly: boolean
}) {
  const { publicLink } = memoriesCopy.share
  const { printModal } = publicLink

  return (
    <div className="flex w-full max-w-[440px] flex-col items-center gap-4 text-center">
      <p className="m-0 text-[11px] font-semibold tracking-[0.18em] text-primary uppercase">
        {printModal.eyebrow}
      </p>

      <div className="flex flex-col gap-1.5">
        <h3 className="m-0 font-serif text-[28px] leading-tight font-medium tracking-[-0.015em] text-ink">
          {memoryTitle}
        </h3>
        {metaLine !== null ? <p className="m-0 text-sm text-ink-soft">{metaLine}</p> : null}
      </div>

      <div
        className={`flex items-center justify-center rounded-2xl border border-line-soft bg-surface p-3 ${qrSizeClass}`}
      >
        {qrDataUrl !== null ? (
          <Image
            src={qrDataUrl}
            alt={isPrintOnly ? '' : publicLink.qrAriaLabel}
            width={220}
            height={220}
            unoptimized
            className="h-full w-full object-contain"
          />
        ) : (
          <div className="h-full w-full animate-pulse rounded-xl bg-canvas" />
        )}
      </div>

      <p className="m-0 max-w-full truncate rounded-full bg-canvas px-4 py-1.5 text-xs font-medium text-ink-soft">
        {shortUrl}
      </p>

      <p className="m-0 text-xs text-muted">{sharedByLine}</p>

      <div className="pt-2">
        <BrandLogo
          src={brandAssets.full.src}
          width={brandAssets.full.width}
          height={brandAssets.full.height}
          alt={printModal.brandAlt}
          size="sm"
        />
      </div>
    </div>
  )
}

export function PublicLinkPrintModal({
  open,
  memoryTitle,
  memoryDateLabel = null,
  memoryPlace = null,
  ownerName = null,
  url,
  qrDataUrl,
  onClose,
}: PublicLinkPrintModalProps) {
  const { folderDialogs, share } = memoriesCopy
  const { printModal } = share.publicLink

  const metaParts = [memoryDateLabel, memoryPlace].filter(
    (part): part is string => part !== null && part.trim() !== '',
  )
  const metaLine = metaParts.length > 0 ? metaParts.join(' · ') : null
  const shortUrl = formatPublicLinkDisplayUrl(url)
  const trimmedOwner = ownerName?.trim() ?? ''
  const sharedByLine =
    trimmedOwner !== '' ? printModal.sharedBy(trimmedOwner) : printModal.sharedByFallback

  const portalTarget = open && typeof document !== 'undefined' ? document.body : null

  return (
    <>
      <Modal
        open={open}
        title={printModal.title}
        closeLabel={folderDialogs.close}
        onClose={onClose}
        size="md"
      >
        <div className="flex flex-col gap-5">
          <div className="flex justify-center rounded-2xl border border-line-soft bg-canvas/55 px-5 py-7">
            <PrintSheetContent
              memoryTitle={memoryTitle}
              metaLine={metaLine}
              shortUrl={shortUrl}
              sharedByLine={sharedByLine}
              qrDataUrl={qrDataUrl}
              qrSizeClass="size-[220px]"
              isPrintOnly={false}
            />
          </div>

          <div className="flex flex-wrap justify-end gap-2.5">
            <Button variant="secondary" size="sm" onClick={onClose}>
              {folderDialogs.cancel}
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={qrDataUrl === null}
              onClick={() => {
                if (typeof window !== 'undefined') {
                  window.print()
                }
              }}
            >
              <PrinterIcon size={16} />
              {printModal.printAction}
            </Button>
          </div>
        </div>
      </Modal>

      {portalTarget !== null
        ? createPortal(
            <div
              data-public-link-print-sheet="true"
              aria-hidden="true"
              className="fixed -left-[9999px] top-0 flex opacity-0 pointer-events-none print:static print:left-auto print:opacity-100 print:pointer-events-auto print:flex print:items-center print:justify-center print:bg-surface print:p-8"
            >
              <style>{PRINT_STYLES}</style>
              <PrintSheetContent
                memoryTitle={memoryTitle}
                metaLine={metaLine}
                shortUrl={shortUrl}
                sharedByLine={sharedByLine}
                qrDataUrl={qrDataUrl}
                qrSizeClass="size-[220px] print:size-[9cm]"
                isPrintOnly
              />
            </div>,
            portalTarget,
          )
        : null}
    </>
  )
}
