import NextLink from 'next/link'
import { Avatar } from '@/components/atoms/Avatar'
import { avatarToneFor } from '@/components/atoms/avatar-tone'
import { UsersIcon } from '@/components/atoms/icons'
import { TextLink } from '@/components/atoms/Link'
import { DashboardCard } from '@/components/molecules/DashboardCard'
import { RetryPanel } from '@/components/molecules/RetryPanel'
import { initialsOf } from '@/lib/initials'
import { routes } from '@/lib/routes'
import { CoverArt } from '@/features/memories/components/CoverArt'
import { memoriesCopy } from '@/features/memories/copy'
import type { SharedGroupsData, SharedItemEntry, SharedOwnerGroup } from '@/features/memories/types'

const TITLE_ID = 'today-shared-title'
const PREVIEW_LIMIT = 3

type PreviewEntry = { owner: SharedOwnerGroup['owner']; entry: SharedItemEntry }

function pickPreview(data: SharedGroupsData): PreviewEntry[] {
  return data.groups
    .flatMap((group) => {
      const first = group.items[0]
      return first === undefined ? [] : [{ owner: group.owner, entry: first }]
    })
    .slice(0, PREVIEW_LIMIT)
}

function SharedPreviewRow({ owner, entry }: PreviewEntry) {
  const { sharedPreview } = memoriesCopy
  const isFolder = entry.type === 'folder'
  const id = isFolder ? entry.folder.id : entry.memory.id
  const title = isFolder ? entry.folder.name : entry.memory.title
  const cover = isFolder ? entry.folder.cover : entry.memory.cover
  const meta = isFolder
    ? sharedPreview.folderMeta(entry.folder.memoryCount)
    : sharedPreview.memoryMeta(
        entry.memory.counts.photos + entry.memory.counts.videos + entry.memory.counts.audios,
      )
  const ownerName = owner.myLabel ?? owner.displayName

  return (
    <li>
      <NextLink
        href={isFolder ? routes.folderDetail(id) : routes.memoryDetail(id)}
        className="flex items-center gap-3 rounded-2xl border border-line-soft p-2.5 transition-colors hover:border-line hover:bg-canvas/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <CoverArt
          src={cover?.url ?? null}
          alt=""
          seed={id}
          className="size-16 shrink-0 rounded-xl"
        />
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="truncate text-sm font-semibold text-ink">{title}</span>
          <span className="truncate text-xs text-muted">{meta}</span>
          <span className="inline-flex items-center gap-1.5 text-xs text-ink-soft">
            <Avatar
              src={owner.avatarUrl}
              alt=""
              initials={initialsOf(owner.displayName)}
              tone={avatarToneFor(owner.userId)}
              size="xs"
              className="size-4 text-[8px]"
            />
            {sharedPreview.fromOwner(ownerName)}
          </span>
        </span>
      </NextLink>
    </li>
  )
}

export function SharedPreviewCard({ data }: { data: SharedGroupsData | null }) {
  const { sharedPreview } = memoriesCopy
  const entries = data === null ? [] : pickPreview(data)

  return (
    <DashboardCard
      id={TITLE_ID}
      icon={<UsersIcon size={15} />}
      title={sharedPreview.title}
      action={
        entries.length > 0 ? (
          <TextLink href={routes.sharedMemories} className="text-sm font-semibold">
            {sharedPreview.seeAll}
          </TextLink>
        ) : undefined
      }
    >
      {data === null ? (
        <RetryPanel message={sharedPreview.loadError} retryLabel={sharedPreview.retry} />
      ) : entries.length === 0 ? (
        <p className="m-0 rounded-2xl bg-canvas px-4 py-4 text-sm text-muted">
          {sharedPreview.empty}
        </p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {entries.map((preview) => (
            <SharedPreviewRow
              key={
                preview.entry.type === 'folder'
                  ? `folder-${preview.entry.folder.id}`
                  : `memory-${preview.entry.memory.id}`
              }
              owner={preview.owner}
              entry={preview.entry}
            />
          ))}
        </ul>
      )}
    </DashboardCard>
  )
}
