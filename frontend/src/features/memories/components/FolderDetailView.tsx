'use client'

import { useRouter } from 'next/navigation'
import { useReducer, useState } from 'react'
import { Button } from '@/components/atoms/Button'
import { IconButton } from '@/components/atoms/IconButton'
import { FolderIcon, PlusIcon, ShareIcon } from '@/components/atoms/icons'
import { Select } from '@/components/atoms/Select'
import { UnstyledButton } from '@/components/atoms/UnstyledButton'
import { Breadcrumbs, type BreadcrumbItem } from '@/components/molecules/Breadcrumbs'
import { DropdownMenu, type DropdownMenuItem } from '@/components/molecules/DropdownMenu'
import { Modal } from '@/components/molecules/Modal'
import { formatAddedDate } from '@/lib/format-date'
import { routes } from '@/lib/routes'
import { listFolderMemoriesPageAction } from '@/features/memories/actions'
import { CoverArt } from '@/features/memories/components/CoverArt'
import {
  FolderCompactRow,
  type FolderCardActionHandlers,
} from '@/features/memories/components/FolderCard'
import { FolderCoverModal } from '@/features/memories/components/FolderCoverModal'
import { FolderDeleteDialog } from '@/features/memories/components/FolderDeleteDialog'
import { FolderFormModal } from '@/features/memories/components/FolderFormModal'
import { FolderEmptyState } from '@/features/memories/components/MemoriesStates'
import { MemoryCard } from '@/features/memories/components/MemoryCard'
import { MemoryComposerModal } from '@/features/memories/components/MemoryComposerModal'
import { PrivacyBadge } from '@/features/memories/components/PrivacyBadge'
import { ShareAccessModal } from '@/features/memories/components/share/ShareAccessModal'
import { memoriesCopy } from '@/features/memories/copy'
import type {
  FolderDetail,
  FolderOption,
  FolderSummary,
  MemoriesListData,
  MemorySort,
  MemorySummary,
} from '@/features/memories/types'
import { useToast } from '@/providers/ToastProvider'

type FolderDialog =
  | null
  | { type: 'create_subfolder' }
  | { type: 'create_memory' }
  | { type: 'rename_folder'; target: { id: string; name: string; parentId: string | null } }
  | { type: 'move_folder'; target: { id: string; name: string; parentId: string | null } }
  | {
      type: 'cover_folder'
      target: { id: string; name: string; cover: FolderDetail['cover'] }
    }
  | { type: 'share_folder'; target: { id: string; name: string } }
  | {
      type: 'delete_folder'
      target: { id: string; name: string; parentId: string | null; isSelf: boolean }
    }
  | { type: 'mobile_fab' }

type PagedState = {
  seedKey: string
  extra: MemorySummary[]
  nextCursor: string | null
  loadingMore: boolean
}

type PagedAction =
  | { type: 'load_start' }
  | { type: 'load_success'; items: MemorySummary[]; nextCursor: string | null }
  | { type: 'load_error' }
  | { type: 'reset'; seedKey: string; nextCursor: string | null }

function pagedReducer(state: PagedState, action: PagedAction): PagedState {
  switch (action.type) {
    case 'load_start':
      return { ...state, loadingMore: true }
    case 'load_success':
      return {
        ...state,
        loadingMore: false,
        extra: [...state.extra, ...action.items],
        nextCursor: action.nextCursor,
      }
    case 'load_error':
      return { ...state, loadingMore: false }
    case 'reset':
      return {
        seedKey: action.seedKey,
        extra: [],
        nextCursor: action.nextCursor,
        loadingMore: false,
      }
  }
}

type FolderDetailViewProps = {
  folder: FolderDetail
  subfolders: FolderSummary[]
  initialMemories: MemoriesListData
  sort: MemorySort
  folderOptions: FolderOption[]
}

export function FolderDetailView({
  folder,
  subfolders,
  initialMemories,
  sort,
  folderOptions,
}: FolderDetailViewProps) {
  const router = useRouter()
  const toast = useToast()
  const { breadcrumbs, counts, folderActions, folderDetail, privacy, root } = memoriesCopy
  const seedKey = `${folder.id}:${sort}:${initialMemories.items.map((item) => item.id).join(',')}`

  const [dialog, setDialog] = useState<FolderDialog>(null)
  const [paged, dispatchPaged] = useReducer(pagedReducer, {
    seedKey,
    extra: [],
    nextCursor: initialMemories.nextCursor,
    loadingMore: false,
  })

  const syncedExtra = paged.seedKey === seedKey ? paged.extra : []
  const syncedCursor = paged.seedKey === seedKey ? paged.nextCursor : initialMemories.nextCursor
  const memories = [...initialMemories.items, ...syncedExtra]

  const isOwner = folder.viewer.role === 'owner'
  const canEdit = folder.viewer.canEdit

  const breadcrumbItems: BreadcrumbItem[] = [
    isOwner
      ? { label: breadcrumbs.mineRoot, href: routes.memories }
      : { label: breadcrumbs.sharedBy(folder.owner?.displayName ?? '') },
    ...folder.breadcrumbs.map((crumb, index) => ({
      label: crumb.name,
      href: index < folder.breadcrumbs.length - 1 ? routes.folderDetail(crumb.id) : undefined,
    })),
  ]

  const subfolderHandlers: FolderCardActionHandlers | undefined = isOwner
    ? {
        onRename: (child) => setDialog({ type: 'rename_folder', target: child }),
        onChangeCover: (child) => setDialog({ type: 'cover_folder', target: child }),
        onShare: (child) => setDialog({ type: 'share_folder', target: child }),
        onMove: (child) => setDialog({ type: 'move_folder', target: child }),
        onDelete: (child) =>
          setDialog({ type: 'delete_folder', target: { ...child, isSelf: false } }),
      }
    : undefined

  const selfMenuItems: DropdownMenuItem[] = isOwner
    ? [
        {
          id: 'rename',
          label: folderActions.rename,
          onSelect: () => setDialog({ type: 'rename_folder', target: folder }),
        },
        {
          id: 'cover',
          label: folderActions.changeCover,
          onSelect: () => setDialog({ type: 'cover_folder', target: folder }),
        },
        {
          id: 'move',
          label: folderActions.move,
          onSelect: () => setDialog({ type: 'move_folder', target: folder }),
        },
        {
          id: 'delete',
          label: folderActions.delete,
          hint: folderActions.deleteHint,
          danger: true,
          onSelect: () => setDialog({ type: 'delete_folder', target: { ...folder, isSelf: true } }),
        },
      ]
    : []

  async function handleLoadMore() {
    if (syncedCursor === null || paged.loadingMore) {
      return
    }
    if (paged.seedKey !== seedKey) {
      dispatchPaged({ type: 'reset', seedKey, nextCursor: initialMemories.nextCursor })
    }
    dispatchPaged({ type: 'load_start' })
    const res = await listFolderMemoriesPageAction(folder.id, sort, syncedCursor)
    if (!res.ok) {
      dispatchPaged({ type: 'load_error' })
      toast.error(res.error.message)
      return
    }
    dispatchPaged({
      type: 'load_success',
      items: res.data.items,
      nextCursor: res.data.nextCursor,
    })
  }

  function handleSortChange(nextSort: MemorySort) {
    const url =
      nextSort === 'happened'
        ? `${routes.folderDetail(folder.id)}?orden=fecha`
        : routes.folderDetail(folder.id)
    router.replace(url)
  }

  function refresh() {
    router.refresh()
  }

  const metaLine = `${counts.folderMeta(folder.memoryCount, folder.folderCount)} · ${counts.createdOn(formatAddedDate(folder.createdAt))}`
  const isEmpty = subfolders.length === 0 && memories.length === 0
  const audienceNames = folder.access?.preview.map((person) => person.displayName) ?? []

  return (
    <div className="flex flex-1 flex-col gap-5 pb-16 md:pb-4">
      <Breadcrumbs items={breadcrumbItems} ariaLabel={breadcrumbs.ariaLabel} />

      <section className="overflow-hidden rounded-card border border-line-soft bg-surface">
        <CoverArt
          src={folder.cover?.url ?? null}
          alt={folder.name}
          seed={folder.id}
          className="h-36 w-full sm:h-48"
        />

        <div className="flex flex-col gap-4 p-5 sm:p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex min-w-0 flex-col gap-2">
              <h1 className="m-0 font-serif text-[30px] leading-tight font-medium tracking-[-0.02em] text-ink sm:text-[36px]">
                {folder.name}
              </h1>
              <p className="m-0 text-xs text-muted sm:text-sm">{metaLine}</p>

              {folder.access !== null ? (
                <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
                  <PrivacyBadge access={folder.access} entity="folder" />
                  {folder.access.peopleCount > 0 ? (
                    <span className="text-xs text-muted">
                      {privacy.viewersInline(audienceNames, folder.access.peopleCount)}
                    </span>
                  ) : null}
                </div>
              ) : null}
            </div>

            <div className="hidden flex-wrap items-center gap-2 md:flex">
              {folder.viewer.canShare ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setDialog({ type: 'share_folder', target: folder })}
                >
                  <ShareIcon size={15} />
                  {folderDetail.shareButton}
                </Button>
              ) : null}

              {canEdit ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setDialog({ type: 'create_subfolder' })}
                >
                  <FolderIcon size={15} />
                  {root.newSubfolder}
                </Button>
              ) : null}

              {canEdit ? (
                <Button size="sm" onClick={() => setDialog({ type: 'create_memory' })}>
                  <PlusIcon size={16} />
                  {root.newMemory}
                </Button>
              ) : null}

              {selfMenuItems.length > 0 ? (
                <DropdownMenu
                  items={selfMenuItems}
                  triggerLabel={folderDetail.menuLabel(folder.name)}
                  variant="surface"
                />
              ) : null}
            </div>
          </div>

          {selfMenuItems.length > 0 ? (
            <div className="flex items-center justify-end gap-2 md:hidden">
              {folder.viewer.canShare ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setDialog({ type: 'share_folder', target: folder })}
                >
                  <ShareIcon size={15} />
                  {folderDetail.shareButton}
                </Button>
              ) : null}
              <DropdownMenu
                items={selfMenuItems}
                triggerLabel={folderDetail.menuLabel(folder.name)}
                variant="surface"
              />
            </div>
          ) : null}
        </div>
      </section>

      {isEmpty ? (
        <FolderEmptyState
          folderName={folder.name}
          canCreateMemory={canEdit}
          canCreateSubfolder={canEdit}
          onCreateMemory={() => setDialog({ type: 'create_memory' })}
          onCreateSubfolder={() => setDialog({ type: 'create_subfolder' })}
        />
      ) : (
        <>
          {subfolders.length > 0 ? (
            <section className="flex flex-col gap-3">
              <h2 className="m-0 text-sm font-semibold text-ink-soft">
                {folderDetail.subfoldersHeading(subfolders.length)}
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {subfolders.map((child) => (
                  <FolderCompactRow key={child.id} folder={child} handlers={subfolderHandlers} />
                ))}
              </div>
            </section>
          ) : null}

          {memories.length > 0 ? (
            <section className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-3">
                <h2 className="m-0 text-sm font-semibold text-ink-soft">
                  {folderDetail.memoriesHeading(folder.memoryCount)}
                </h2>
                <Select
                  size="sm"
                  shape="pill"
                  aria-label={folderDetail.sortLabel}
                  value={sort}
                  onChange={(event) =>
                    handleSortChange(event.target.value === 'happened' ? 'happened' : 'recent')
                  }
                  className="h-9 text-xs"
                >
                  <option value="recent">{folderDetail.sortRecent}</option>
                  <option value="happened">{folderDetail.sortHappened}</option>
                </Select>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {memories.map((memory) => (
                  <MemoryCard key={memory.id} memory={memory} />
                ))}
              </div>

              {syncedCursor !== null ? (
                <div className="flex justify-center pt-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    loading={paged.loadingMore}
                    onClick={() => void handleLoadMore()}
                  >
                    {folderDetail.loadMore}
                  </Button>
                </div>
              ) : null}
            </section>
          ) : null}
        </>
      )}

      {canEdit ? (
        <div className="fixed right-4 bottom-20 z-20 md:hidden">
          <IconButton
            variant="primary"
            size="lg"
            aria-label={root.fabLabel}
            onClick={() => setDialog({ type: 'mobile_fab' })}
          >
            <PlusIcon size={22} />
          </IconButton>
        </div>
      ) : null}

      {dialog?.type === 'mobile_fab' ? (
        <Modal
          open
          title={root.fabFolderSheetTitle(folder.name)}
          closeLabel={memoriesCopy.folderDialogs.close}
          onClose={() => setDialog(null)}
          size="sm"
        >
          <div className="flex flex-col gap-2">
            {canEdit ? (
              <UnstyledButton
                onClick={() => setDialog({ type: 'create_memory' })}
                className="flex w-full items-center gap-3 rounded-2xl px-3.5 py-3 text-left text-[15px] font-medium text-ink transition-colors hover:bg-surface-hover"
              >
                <PlusIcon size={18} className="text-primary" />
                {root.newMemory}
              </UnstyledButton>
            ) : null}
            {canEdit ? (
              <UnstyledButton
                onClick={() => setDialog({ type: 'create_subfolder' })}
                className="flex w-full items-center gap-3 rounded-2xl px-3.5 py-3 text-left text-[15px] font-medium text-ink transition-colors hover:bg-surface-hover"
              >
                <FolderIcon size={18} className="text-primary" />
                {root.newSubfolder}
              </UnstyledButton>
            ) : null}
          </div>
        </Modal>
      ) : null}

      {dialog?.type === 'create_subfolder' ? (
        <FolderFormModal
          key={`create-sub-${folder.id}`}
          open
          mode="create"
          folderOptions={folderOptions}
          defaultParentId={folder.id}
          onClose={() => setDialog(null)}
          onSaved={refresh}
        />
      ) : null}

      {dialog?.type === 'rename_folder' ? (
        <FolderFormModal
          key={`rename-${dialog.target.id}`}
          open
          mode="rename"
          folderOptions={folderOptions}
          initialFolder={dialog.target}
          onClose={() => setDialog(null)}
          onSaved={refresh}
        />
      ) : null}

      {dialog?.type === 'move_folder' ? (
        <FolderFormModal
          key={`move-${dialog.target.id}`}
          open
          mode="move"
          folderOptions={folderOptions}
          initialFolder={dialog.target}
          onClose={() => setDialog(null)}
          onSaved={refresh}
        />
      ) : null}

      {dialog?.type === 'cover_folder' ? (
        <FolderCoverModal
          key={`cover-${dialog.target.id}`}
          open
          folderId={dialog.target.id}
          folderName={dialog.target.name}
          currentCover={dialog.target.cover}
          onClose={() => setDialog(null)}
          onUpdated={refresh}
        />
      ) : null}

      {dialog?.type === 'share_folder' ? (
        <ShareAccessModal
          key={`share-folder-${dialog.target.id}`}
          open
          resourceType="folder"
          folderId={dialog.target.id}
          resourceTitle={dialog.target.name}
          onClose={() => setDialog(null)}
          onSaved={refresh}
        />
      ) : null}

      <FolderDeleteDialog
        folder={dialog?.type === 'delete_folder' ? dialog.target : null}
        onClose={() => setDialog(null)}
        onDeleted={() => {
          if (dialog?.type === 'delete_folder' && dialog.target.isSelf) {
            router.push(
              folder.parentId !== null ? routes.folderDetail(folder.parentId) : routes.memories,
            )
            return
          }
          refresh()
        }}
      />

      {dialog?.type === 'create_memory' ? (
        <MemoryComposerModal
          key={`create-memory-${folder.id}`}
          open
          mode="create"
          folderOptions={folderOptions}
          defaultFolderId={folder.id}
          onClose={() => setDialog(null)}
          onSaved={refresh}
        />
      ) : null}
    </div>
  )
}
