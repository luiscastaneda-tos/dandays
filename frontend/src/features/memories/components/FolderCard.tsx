'use client'

import NextLink from 'next/link'
import { ChevronRightIcon, FolderIcon } from '@/components/atoms/icons'
import { DropdownMenu, type DropdownMenuItem } from '@/components/molecules/DropdownMenu'
import { routes } from '@/lib/routes'
import { CoverArt } from '@/features/memories/components/CoverArt'
import { PrivacyBadge } from '@/features/memories/components/PrivacyBadge'
import { memoriesCopy } from '@/features/memories/copy'
import type { FolderSummary } from '@/features/memories/types'

export type FolderCardActionHandlers = {
  onRename: (folder: FolderSummary) => void
  onChangeCover: (folder: FolderSummary) => void
  onShare: (folder: FolderSummary) => void
  onMove: (folder: FolderSummary) => void
  onDelete: (folder: FolderSummary) => void
}

function buildFolderMenuItems(
  folder: FolderSummary,
  handlers: FolderCardActionHandlers,
): DropdownMenuItem[] {
  const { folderActions } = memoriesCopy
  return [
    {
      id: 'rename',
      label: folderActions.rename,
      onSelect: () => handlers.onRename(folder),
    },
    {
      id: 'cover',
      label: folderActions.changeCover,
      onSelect: () => handlers.onChangeCover(folder),
    },
    {
      id: 'share',
      label: folderActions.share,
      onSelect: () => handlers.onShare(folder),
    },
    {
      id: 'move',
      label: folderActions.move,
      onSelect: () => handlers.onMove(folder),
    },
    {
      id: 'delete',
      label: folderActions.delete,
      hint: folderActions.deleteHint,
      danger: true,
      onSelect: () => handlers.onDelete(folder),
    },
  ]
}

type FolderCardProps = {
  folder: FolderSummary
  handlers?: FolderCardActionHandlers
}

export function FolderCard({ folder, handlers }: FolderCardProps) {
  const meta = memoriesCopy.counts.folderMeta(folder.memoryCount, folder.folderCount)
  const menuItems = handlers === undefined ? [] : buildFolderMenuItems(folder, handlers)

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-memo border border-line-soft bg-surface transition-[border-color,box-shadow] hover:border-line hover:shadow-sm">
      <NextLink
        href={routes.folderDetail(folder.id)}
        aria-label={folder.name}
        className="flex flex-1 flex-col focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <CoverArt
          src={folder.cover?.url ?? null}
          alt={folder.name}
          seed={folder.id}
          className="aspect-[16/10] w-full"
        />
        <div className="flex flex-1 flex-col gap-2.5 p-3.5">
          <div className="flex flex-col gap-0.5 pr-8">
            <div className="flex items-center gap-1.5 text-ink">
              <FolderIcon size={15} className="flex-none text-muted" />
              <h3 className="m-0 truncate text-[15px] font-semibold text-ink">{folder.name}</h3>
            </div>
            <p className="m-0 text-xs text-muted">{meta}</p>
          </div>
          <div className="mt-auto">
            <PrivacyBadge access={folder.access} entity="folder" />
          </div>
        </div>
      </NextLink>

      {menuItems.length > 0 ? (
        <div className="absolute right-2 bottom-10 z-10">
          <DropdownMenu
            items={menuItems}
            triggerLabel={memoriesCopy.folderDetail.menuLabel(folder.name)}
          />
        </div>
      ) : null}
    </article>
  )
}

export function FolderCompactRow({
  folder,
  handlers,
}: {
  folder: FolderSummary
  handlers?: FolderCardActionHandlers
}) {
  const meta = memoriesCopy.counts.folderMeta(folder.memoryCount, folder.folderCount)
  const menuItems = handlers === undefined ? [] : buildFolderMenuItems(folder, handlers)

  return (
    <article className="relative flex items-center gap-2 rounded-2xl border border-line-soft bg-surface p-2.5 transition-colors hover:border-line">
      <NextLink
        href={routes.folderDetail(folder.id)}
        aria-label={folder.name}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <CoverArt
          src={folder.cover?.url ?? null}
          alt={folder.name}
          seed={folder.id}
          className="size-12 flex-none rounded-xl"
        />
        <div className="min-w-0 flex-1">
          <p className="m-0 truncate text-sm font-semibold text-ink">{folder.name}</p>
          <p className="m-0 truncate text-xs text-muted">{meta}</p>
        </div>
        <div className="hidden flex-none sm:block">
          <PrivacyBadge access={folder.access} entity="folder" showAvatars={false} />
        </div>
        {menuItems.length === 0 ? (
          <ChevronRightIcon size={16} className="flex-none text-muted" />
        ) : null}
      </NextLink>

      {menuItems.length > 0 ? (
        <DropdownMenu
          items={menuItems}
          triggerLabel={memoriesCopy.folderDetail.menuLabel(folder.name)}
        />
      ) : null}
    </article>
  )
}
