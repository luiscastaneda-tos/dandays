'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Button } from '@/components/atoms/Button'
import { IconButton } from '@/components/atoms/IconButton'
import { FolderIcon, PlusIcon } from '@/components/atoms/icons'
import { UnstyledButton } from '@/components/atoms/UnstyledButton'
import { Modal } from '@/components/molecules/Modal'
import {
  FolderCard,
  FolderCompactRow,
  type FolderCardActionHandlers,
} from '@/features/memories/components/FolderCard'
import { FolderCoverModal } from '@/features/memories/components/FolderCoverModal'
import { FolderDeleteDialog } from '@/features/memories/components/FolderDeleteDialog'
import { FolderFormModal } from '@/features/memories/components/FolderFormModal'
import { MemoriesHeaderBar } from '@/features/memories/components/MemoriesHeaderBar'
import {
  MemoriesErrorState,
  MemoriesFirstTimeState,
} from '@/features/memories/components/MemoriesStates'
import { MemoryCard } from '@/features/memories/components/MemoryCard'
import { MemoryComposerModal } from '@/features/memories/components/MemoryComposerModal'
import { ShareAccessModal } from '@/features/memories/components/share/ShareAccessModal'
import { memoriesCopy } from '@/features/memories/copy'
import type { FolderOption, FolderSummary, MemorySummary } from '@/features/memories/types'

type ActiveDialog =
  | null
  | { type: 'create_folder' }
  | { type: 'rename_folder'; folder: FolderSummary }
  | { type: 'move_folder'; folder: FolderSummary }
  | { type: 'cover_folder'; folder: FolderSummary }
  | { type: 'share_folder'; folder: FolderSummary }
  | { type: 'delete_folder'; folder: FolderSummary }
  | { type: 'create_memory' }
  | { type: 'mobile_fab' }

type MemoriesRootViewProps = {
  initialStatus: 'ok' | 'error'
  folders: FolderSummary[]
  recentMemories: MemorySummary[]
  folderOptions: FolderOption[]
}

export function MemoriesRootView({
  initialStatus,
  folders,
  recentMemories,
  folderOptions,
}: MemoriesRootViewProps) {
  const router = useRouter()
  const { root } = memoriesCopy
  const [dialog, setDialog] = useState<ActiveDialog>(null)

  const folderHandlers: FolderCardActionHandlers = {
    onRename: (folder) => setDialog({ type: 'rename_folder', folder }),
    onChangeCover: (folder) => setDialog({ type: 'cover_folder', folder }),
    onShare: (folder) => setDialog({ type: 'share_folder', folder }),
    onMove: (folder) => setDialog({ type: 'move_folder', folder }),
    onDelete: (folder) => setDialog({ type: 'delete_folder', folder }),
  }

  const defaultFolderId = folderOptions[0]?.id ?? folders[0]?.id ?? ''
  const hasFolders = folders.length > 0

  function refresh() {
    router.refresh()
  }

  return (
    <div className="flex flex-1 flex-col gap-5 pb-16 md:pb-4">
      <MemoriesHeaderBar activeTab="mine" activeView="folders" />

      {initialStatus === 'error' ? (
        <MemoriesErrorState onRetry={refresh} />
      ) : !hasFolders ? (
        <MemoriesFirstTimeState onCreateFolder={() => setDialog({ type: 'create_folder' })} />
      ) : (
        <>
          <div className="hidden items-center justify-between gap-3 md:flex">
            <span className="text-sm font-medium text-ink-soft">{root.sectionLabel}</span>
            <div className="flex items-center gap-2.5">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setDialog({ type: 'create_folder' })}
              >
                <FolderIcon size={16} />
                {root.newFolder}
              </Button>
              <Button size="sm" onClick={() => setDialog({ type: 'create_memory' })}>
                <PlusIcon size={16} />
                {root.newMemory}
              </Button>
            </div>
          </div>

          <section className="flex flex-col gap-3">
            <h2 className="m-0 text-sm font-semibold text-ink-soft">
              {root.foldersHeading(folders.length)}
            </h2>

            <div className="hidden grid-cols-2 gap-4 md:grid lg:grid-cols-4">
              {folders.map((folder) => (
                <FolderCard key={folder.id} folder={folder} handlers={folderHandlers} />
              ))}
              <UnstyledButton
                onClick={() => setDialog({ type: 'create_folder' })}
                className="flex min-h-[210px] flex-col items-center justify-center gap-2 rounded-memo border border-dashed border-line bg-surface/50 text-sm font-medium text-muted transition-colors hover:border-primary hover:bg-primary-soft/25 hover:text-primary"
              >
                <PlusIcon size={20} />
                <span>{root.newFolder}</span>
              </UnstyledButton>
            </div>

            <div className="flex flex-col gap-2.5 md:hidden">
              {folders.map((folder) => (
                <FolderCompactRow key={folder.id} folder={folder} handlers={folderHandlers} />
              ))}
            </div>
          </section>

          {recentMemories.length > 0 ? (
            <section className="flex flex-col gap-3 pt-2">
              <h2 className="m-0 text-sm font-semibold text-ink-soft">{root.recentHeading}</h2>
              <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
                {recentMemories.map((memory) => (
                  <MemoryCard key={memory.id} memory={memory} showFolderName />
                ))}
              </div>
            </section>
          ) : null}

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
        </>
      )}

      {dialog?.type === 'mobile_fab' ? (
        <Modal
          open
          title={root.fabSheetTitle}
          closeLabel={memoriesCopy.folderDialogs.close}
          onClose={() => setDialog(null)}
          size="sm"
        >
          <div className="flex flex-col gap-2">
            <UnstyledButton
              onClick={() => setDialog({ type: 'create_memory' })}
              className="flex w-full items-center gap-3 rounded-2xl px-3.5 py-3 text-left text-[15px] font-medium text-ink transition-colors hover:bg-surface-hover"
            >
              <PlusIcon size={18} className="text-primary" />
              {root.newMemory}
            </UnstyledButton>
            <UnstyledButton
              onClick={() => setDialog({ type: 'create_folder' })}
              className="flex w-full items-center gap-3 rounded-2xl px-3.5 py-3 text-left text-[15px] font-medium text-ink transition-colors hover:bg-surface-hover"
            >
              <FolderIcon size={18} className="text-primary" />
              {root.newFolder}
            </UnstyledButton>
          </div>
        </Modal>
      ) : null}

      {dialog?.type === 'create_folder' ? (
        <FolderFormModal
          key="create-folder"
          open
          mode="create"
          folderOptions={folderOptions}
          onClose={() => setDialog(null)}
          onSaved={refresh}
        />
      ) : null}

      {dialog?.type === 'rename_folder' ? (
        <FolderFormModal
          key={`rename-${dialog.folder.id}`}
          open
          mode="rename"
          folderOptions={folderOptions}
          initialFolder={dialog.folder}
          onClose={() => setDialog(null)}
          onSaved={refresh}
        />
      ) : null}

      {dialog?.type === 'move_folder' ? (
        <FolderFormModal
          key={`move-${dialog.folder.id}`}
          open
          mode="move"
          folderOptions={folderOptions}
          initialFolder={dialog.folder}
          onClose={() => setDialog(null)}
          onSaved={refresh}
        />
      ) : null}

      {dialog?.type === 'cover_folder' ? (
        <FolderCoverModal
          key={`cover-${dialog.folder.id}`}
          open
          folderId={dialog.folder.id}
          folderName={dialog.folder.name}
          currentCover={dialog.folder.cover}
          onClose={() => setDialog(null)}
          onUpdated={refresh}
        />
      ) : null}

      {dialog?.type === 'share_folder' ? (
        <ShareAccessModal
          key={`share-${dialog.folder.id}`}
          open
          resourceType="folder"
          folderId={dialog.folder.id}
          resourceTitle={dialog.folder.name}
          onClose={() => setDialog(null)}
          onSaved={refresh}
        />
      ) : null}

      <FolderDeleteDialog
        folder={dialog?.type === 'delete_folder' ? dialog.folder : null}
        onClose={() => setDialog(null)}
        onDeleted={refresh}
      />

      {dialog?.type === 'create_memory' && defaultFolderId !== '' ? (
        <MemoryComposerModal
          key="create-memory-root"
          open
          mode="create"
          folderOptions={folderOptions}
          defaultFolderId={defaultFolderId}
          onClose={() => setDialog(null)}
          onSaved={refresh}
        />
      ) : null}
    </div>
  )
}
