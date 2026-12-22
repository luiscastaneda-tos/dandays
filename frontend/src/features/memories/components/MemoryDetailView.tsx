'use client'

import Image from 'next/image'
import NextLink from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Avatar } from '@/components/atoms/Avatar'
import { avatarToneFor } from '@/components/atoms/avatar-tone'
import { Button } from '@/components/atoms/Button'
import { UnstyledButton } from '@/components/atoms/UnstyledButton'
import {
  CalendarIcon,
  ChevronRightIcon,
  FolderIcon,
  LockIcon,
  MapPinIcon,
  PhotoIcon,
  PlusIcon,
  ShareIcon,
  UsersIcon,
} from '@/components/atoms/icons'
import { AvatarStack } from '@/components/molecules/AvatarStack'
import { Breadcrumbs, type BreadcrumbItem } from '@/components/molecules/Breadcrumbs'
import { ConfirmDialog } from '@/components/molecules/ConfirmDialog'
import { DropdownMenu, type DropdownMenuItem } from '@/components/molecules/DropdownMenu'
import { callServerAction } from '@/lib/action-result'
import { getEmotionItem, type EmotionCatalogItem } from '@/lib/emotions'
import {
  formatAddedDate,
  formatBirthdayFull,
  formatCalendarDateShort,
  formatLongDate,
} from '@/lib/format-date'
import { initialsOf } from '@/lib/initials'
import { routes } from '@/lib/routes'
import { deleteMemoryAction } from '@/features/memories/actions'
import { MediaLightbox } from '@/features/memories/components/MediaLightbox'
import { MediaTileContent } from '@/features/memories/components/MediaTileContent'
import { MediaUploadModal } from '@/features/memories/components/MediaUploadModal'
import { MemoryCommentsSection } from '@/features/memories/components/MemoryCommentsSection'
import { MemoryComposerModal } from '@/features/memories/components/MemoryComposerModal'
import { MemoryCoverModal } from '@/features/memories/components/MemoryCoverModal'
import { MemoryLikesBar } from '@/features/memories/components/MemoryLikesBar'
import { ShareAccessModal } from '@/features/memories/components/share/ShareAccessModal'
import { memoriesCopy } from '@/features/memories/copy'
import type { FolderOption, MediaItem, MemoryDetail } from '@/features/memories/types'
import { useToast } from '@/providers/ToastProvider'

type DetailDialog = null | 'edit' | 'upload' | 'cover' | 'delete' | 'share'

type MemoryDetailViewProps = {
  memory: MemoryDetail
  mediaItems: MediaItem[]
  folderOptions: FolderOption[]
  initialPhotoId: string | null
}

export function MemoryDetailView({
  memory,
  mediaItems,
  folderOptions,
  initialPhotoId,
}: MemoryDetailViewProps) {
  const router = useRouter()
  const toast = useToast()
  const { breadcrumbs, folderDialogs, memoryDetail, privacy, toasts } = memoriesCopy
  const [dialog, setDialog] = useState<DetailDialog>(null)
  const [deleting, setDeleting] = useState(false)
  const [commentCountDelta, setCommentCountDelta] = useState(0)

  const isOwner = memory.viewer.role === 'owner'
  const mentions = memory.mentions ?? []

  const breadcrumbItems: BreadcrumbItem[] = [
    isOwner
      ? { label: breadcrumbs.mineRoot, href: routes.memories }
      : { label: breadcrumbs.sharedBy(memory.owner.displayName) },
    ...memory.breadcrumbs.map((crumb) => ({
      label: crumb.name,
      href: routes.folderDetail(crumb.id),
    })),
    { label: memory.title },
  ]

  const coverId = memory.cover?.mediaId ?? null
  const independentCoverUrl =
    memory.cover !== null && memory.cover.mediaId === null ? memory.cover.url : null
  const orderedMedia =
    coverId === null
      ? mediaItems
      : [
          ...mediaItems.filter((item) => item.id === coverId),
          ...mediaItems.filter((item) => item.id !== coverId),
        ]
  const featuredItem = orderedMedia[0] ?? null
  const sideItems = orderedMedia.slice(1, 5)
  const totalMediaCount = Math.max(
    orderedMedia.length,
    memory.counts.photos + memory.counts.videos + memory.counts.audios,
  )
  const overflowCount = Math.max(0, totalMediaCount - 5)
  const photosOnly = mediaItems.filter((item) => item.kind === 'photo')

  const activeFolderCrumb = memory.breadcrumbs.at(-1)
  const folderName = activeFolderCrumb?.name ?? ''
  const dateLabel = formatCalendarDateShort(memory.happenedAt) ?? formatAddedDate(memory.createdAt)
  const longDateLabel = formatBirthdayFull(memory.happenedAt) ?? formatLongDate(memory.createdAt)

  function openLightbox(mediaId: string) {
    router.replace(`${routes.memoryDetail(memory.id)}?foto=${mediaId}`, { scroll: false })
  }

  function closeLightbox() {
    router.replace(routes.memoryDetail(memory.id), { scroll: false })
  }

  function refresh() {
    router.refresh()
  }

  async function handleDeleteMemory() {
    setDeleting(true)
    const res = await callServerAction(() => deleteMemoryAction(memory.id, memory.folder.id))
    setDeleting(false)
    if (!res.ok) {
      toast.error(res.error.message)
      return
    }
    toast.success(toasts.memoryDeleted)
    router.push(routes.folderDetail(memory.folder.id))
  }

  const menuItems: DropdownMenuItem[] = isOwner
    ? [
        {
          id: 'edit',
          label: memoryDetail.edit,
          onSelect: () => setDialog('edit'),
        },
        {
          id: 'cover',
          label: memoryDetail.chooseCover,
          onSelect: () => setDialog('cover'),
        },
        {
          id: 'move',
          label: memoryDetail.move,
          onSelect: () => setDialog('edit'),
        },
        {
          id: 'delete',
          label: memoryDetail.delete,
          danger: true,
          onSelect: () => setDialog('delete'),
        },
      ]
    : []

  const access = memory.access
  const emotionItems = memory.emotions
    .map((slug) => getEmotionItem(slug))
    .filter((item): item is EmotionCatalogItem => item !== null)
  const privacySummary =
    access === null
      ? null
      : access.peopleCount === 0
        ? privacy.private
        : privacy.viewersInline(
            access.preview.map((person) => person.displayName),
            access.peopleCount,
          )

  return (
    <div className="flex flex-1 flex-col gap-5 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Breadcrumbs items={breadcrumbItems} ariaLabel={breadcrumbs.ariaLabel} />

        <div className="flex flex-wrap items-center gap-2">
          {memory.viewer.canShare && access !== null && privacySummary !== null ? (
            <Button
              variant="secondary"
              size="sm"
              aria-label={memoryDetail.privacyButtonAria(privacySummary)}
              onClick={() => setDialog('share')}
            >
              {access.peopleCount === 0 ? <LockIcon size={15} /> : <UsersIcon size={15} />}
              <span>{memoryDetail.privacyButton}</span>
              <span className="max-w-[160px] truncate font-normal text-muted">
                {privacySummary}
              </span>
            </Button>
          ) : null}

          {memory.viewer.canShare ? (
            <Button variant="secondary" size="sm" onClick={() => setDialog('share')}>
              <ShareIcon size={15} />
              {memoryDetail.share}
            </Button>
          ) : null}

          {memory.viewer.canUpload ? (
            <Button size="sm" onClick={() => setDialog('upload')}>
              <PlusIcon size={16} />
              {memoryDetail.addPhotos}
            </Button>
          ) : null}

          {menuItems.length > 0 ? (
            <DropdownMenu
              items={menuItems}
              triggerLabel={memoryDetail.menuLabel}
              variant="surface"
            />
          ) : null}
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex flex-col gap-5">
          <article className="flex flex-col gap-5 rounded-card border border-line-soft bg-surface p-5 sm:p-6">
            <div className="flex flex-col gap-2">
              <h1 className="m-0 font-serif text-[28px] leading-tight font-medium tracking-[-0.02em] text-ink sm:text-[34px]">
                {memory.title}
              </h1>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted sm:text-sm">
                <span className="inline-flex items-center gap-1.5">
                  <CalendarIcon size={14} />
                  {dateLabel}
                </span>

                {memory.place !== null ? (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPinIcon size={14} />
                    {memory.place}
                  </span>
                ) : null}

                {emotionItems.length > 0 ? (
                  <span className="inline-flex flex-wrap items-center gap-1.5">
                    {emotionItems.map((item) => (
                      <span
                        key={item.slug}
                        title={item.description}
                        className="inline-flex items-center rounded-full border border-line-soft bg-canvas/70 px-2.5 py-0.5 text-xs font-medium text-ink"
                      >
                        {item.label}
                      </span>
                    ))}
                  </span>
                ) : null}

                {activeFolderCrumb !== undefined ? (
                  <NextLink
                    href={routes.folderDetail(activeFolderCrumb.id)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-canvas px-2.5 py-0.5 text-xs font-medium text-ink-soft transition-colors hover:text-primary"
                  >
                    <FolderIcon size={13} />
                    {activeFolderCrumb.name}
                  </NextLink>
                ) : null}
              </div>
            </div>

            {independentCoverUrl !== null ? (
              <div className="relative aspect-[16/7] max-h-72 w-full overflow-hidden rounded-2xl bg-canvas">
                <Image
                  src={independentCoverUrl}
                  alt={memory.title}
                  fill
                  unoptimized
                  className="object-cover"
                />
                <span className="absolute top-2.5 left-2.5 rounded-full bg-ink/70 px-2.5 py-1 text-[11px] font-medium text-on-primary">
                  {memoryDetail.coverBadge}
                </span>
              </div>
            ) : null}

            {featuredItem !== null ? (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <UnstyledButton
                  aria-label={memoryDetail.openPhoto(1, totalMediaCount)}
                  onClick={() => openLightbox(featuredItem.id)}
                  className={`relative overflow-hidden rounded-2xl bg-canvas ${
                    sideItems.length > 0
                      ? 'col-span-2 aspect-[4/3] sm:row-span-2 sm:aspect-auto sm:min-h-[280px]'
                      : 'col-span-2 aspect-[16/10] sm:col-span-4'
                  }`}
                >
                  <MediaTileContent item={featuredItem} />
                  {featuredItem.id === coverId ? (
                    <span className="absolute top-2.5 left-2.5 rounded-full bg-ink/70 px-2.5 py-1 text-[11px] font-medium text-on-primary">
                      {memoryDetail.coverBadge}
                    </span>
                  ) : null}
                </UnstyledButton>

                {sideItems.map((item, index) => {
                  const isLastWithOverflow = index === sideItems.length - 1 && overflowCount > 0
                  return isLastWithOverflow ? (
                    <NextLink
                      key={item.id}
                      href={routes.memoryPhotos(memory.id)}
                      className="relative aspect-square overflow-hidden rounded-2xl bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    >
                      <MediaTileContent item={item} />
                      <span className="absolute inset-0 flex items-center justify-center bg-ink/55 px-2 text-center text-base font-semibold text-on-primary">
                        {memoryDetail.seeAllTile(totalMediaCount)}
                      </span>
                    </NextLink>
                  ) : (
                    <UnstyledButton
                      key={item.id}
                      aria-label={memoryDetail.openPhoto(index + 2, totalMediaCount)}
                      onClick={() => openLightbox(item.id)}
                      className="relative aspect-square overflow-hidden rounded-2xl bg-canvas"
                    >
                      <MediaTileContent item={item} />
                    </UnstyledButton>
                  )
                })}
              </div>
            ) : (
              <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-line bg-canvas/55 px-6 py-10 text-center">
                <div className="flex size-11 items-center justify-center rounded-2xl bg-primary-soft text-primary">
                  <PhotoIcon size={20} />
                </div>
                <div className="flex flex-col gap-1">
                  <p className="m-0 text-sm font-semibold text-ink">{memoryDetail.noMediaTitle}</p>
                  <p className="m-0 text-xs text-muted">{memoryDetail.noMediaDescription}</p>
                </div>
                {memory.viewer.canUpload ? (
                  <Button size="sm" onClick={() => setDialog('upload')}>
                    <PlusIcon size={15} />
                    {memoryDetail.addPhotos}
                  </Button>
                ) : null}
              </div>
            )}

            {totalMediaCount > 1 ? (
              <NextLink
                href={routes.memoryPhotos(memory.id)}
                className="-mt-2 inline-flex items-center gap-1 self-end text-sm font-semibold text-primary hover:underline"
              >
                {memoryDetail.seeAll(totalMediaCount)}
                <ChevronRightIcon size={15} />
              </NextLink>
            ) : null}

            {memory.description !== null ? (
              <p className="m-0 text-[15px] leading-relaxed whitespace-pre-wrap text-ink-soft">
                {memory.description}
              </p>
            ) : null}

            {isOwner && mentions.length > 0 ? (
              <div className="flex flex-col gap-2 border-t border-divider-soft pt-4">
                <h2 className="m-0 text-xs font-semibold tracking-[0.04em] text-muted uppercase">
                  {memoryDetail.mentionsHeading}
                </h2>
                <div className="flex flex-wrap gap-2">
                  {mentions.map((mention) => (
                    <NextLink
                      key={mention.personId}
                      href={routes.personDetail(mention.personId)}
                      className="inline-flex items-center gap-2 rounded-full border border-line-soft bg-canvas/70 py-1 pr-3 pl-1 text-xs font-medium text-ink transition-colors hover:border-primary/40 hover:text-primary"
                    >
                      <Avatar
                        src={mention.avatarUrl}
                        alt={mention.displayName}
                        initials={initialsOf(mention.displayName)}
                        tone={avatarToneFor(mention.personId)}
                        size="xs"
                        className="size-6 text-[10px]"
                      />
                      <span>{mention.displayName}</span>
                    </NextLink>
                  ))}
                </div>
              </div>
            ) : null}
            <MemoryLikesBar
              key={`likes-${memory.id}`}
              memoryId={memory.id}
              initialLiked={memory.likes.likedByMe}
              initialMyReaction={memory.likes.myReaction}
              initialReactionCounts={memory.likes.reactionCounts}
              initialCount={memory.counts.likes}
              commentCount={Math.max(0, memory.counts.comments + commentCountDelta)}
              previewPeople={memory.likes.preview}
            />
          </article>

          <section className="rounded-card border border-line-soft bg-surface p-5 sm:p-6">
            <MemoryCommentsSection
              key={`comments-${memory.id}`}
              memoryId={memory.id}
              onOpenPhoto={openLightbox}
              onCountChange={(delta) => setCommentCountDelta((current) => current + delta)}
            />
          </section>
        </div>

        <aside className="flex flex-col gap-4">
          {isOwner && access !== null ? (
            <section className="flex flex-col gap-3 rounded-card border border-line-soft bg-surface p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="m-0 text-sm font-semibold text-ink">
                  {memoryDetail.whoSeesHeading}
                </h2>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setDialog('share')}
                  className="min-h-0 px-1 py-0.5 text-xs"
                >
                  {memoryDetail.whoSeesManage}
                </Button>
              </div>

              {access.peopleCount === 0 ? (
                <p className="m-0 text-sm text-muted">{memoryDetail.whoSeesPrivate}</p>
              ) : (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-2.5">
                    <AvatarStack
                      items={access.preview.map((person, index) => ({
                        id: `${person.displayName}-${String(index)}`,
                        label: person.displayName,
                        avatarUrl: person.avatarUrl,
                      }))}
                      totalCount={access.peopleCount}
                      ariaLabel={privacy.viewersLabel(
                        access.preview.map((person) => person.displayName),
                        access.peopleCount,
                      )}
                    />
                    <span className="text-sm font-medium text-ink">
                      {memoryDetail.whoSeesPeopleCount(access.peopleCount)}
                    </span>
                  </div>
                  {access.inherited !== null ? (
                    <p className="m-0 text-xs text-muted">
                      {privacy.inheritedFrom(access.inherited.fromFolder.name)}
                    </p>
                  ) : null}
                  {access.direct.contribute > 0 ? (
                    <p className="m-0 text-xs text-success">
                      {memoryDetail.whoSeesPeopleCount(access.direct.contribute)} · suben fotos
                    </p>
                  ) : null}
                </div>
              )}
            </section>
          ) : null}

          <section className="flex flex-col gap-3 rounded-card border border-line-soft bg-surface p-5">
            <h2 className="m-0 text-sm font-semibold text-ink">
              {memoryDetail.contributionsHeading(
                memory.counts.photos + memory.counts.videos + memory.counts.audios,
              )}
            </h2>

            {memory.contributions.length === 0 ? (
              <p className="m-0 text-xs text-muted">{memoryDetail.contributionsEmpty}</p>
            ) : (
              <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
                {memory.contributions.map((entry) => {
                  const totalFiles = entry.photos + entry.videos + entry.audios
                  return (
                    <li
                      key={entry.user.userId}
                      className="flex items-center gap-2.5 text-sm text-ink-soft"
                    >
                      <Avatar
                        src={entry.user.avatarUrl}
                        alt={entry.user.displayName}
                        initials={initialsOf(entry.user.displayName)}
                        tone={avatarToneFor(entry.user.userId)}
                        size="xs"
                        className="size-7 text-[11px]"
                      />
                      <span className="truncate text-xs font-medium text-ink">
                        {memoryDetail.contributionLine(entry.user.displayName, totalFiles)}
                      </span>
                    </li>
                  )
                })}
              </ul>
            )}

            {isOwner && memory.storageBytes !== null ? (
              <p className="m-0 border-t border-divider-soft pt-3 text-xs text-muted">
                {memoryDetail.storageNotice(memory.storageBytes)}
              </p>
            ) : null}
          </section>
        </aside>
      </div>

      {dialog === 'edit' ? (
        <MemoryComposerModal
          key={`edit-memory-${memory.id}`}
          open
          mode="edit"
          folderOptions={folderOptions}
          defaultFolderId={memory.folder.id}
          initialMemory={memory}
          onClose={() => setDialog(null)}
          onSaved={refresh}
        />
      ) : null}

      {dialog === 'upload' ? (
        <MediaUploadModal
          key={`upload-memory-${memory.id}`}
          open
          memoryId={memory.id}
          folderId={memory.folder.id}
          memoryTitle={memory.title}
          onClose={() => setDialog(null)}
          onUploaded={refresh}
        />
      ) : null}

      {dialog === 'cover' ? (
        <MemoryCoverModal
          key={`cover-memory-${memory.id}`}
          open
          memoryId={memory.id}
          folderId={memory.folder.id}
          currentCover={memory.cover}
          photos={photosOnly}
          onClose={() => setDialog(null)}
          onUpdated={refresh}
        />
      ) : null}

      {dialog === 'share' ? (
        <ShareAccessModal
          key={`share-memory-${memory.id}`}
          open
          resourceType="memory"
          memoryId={memory.id}
          folderId={memory.folder.id}
          resourceTitle={memory.title}
          canShare={memory.viewer.canShare}
          ownerName={memory.owner.displayName}
          memoryDateLabel={longDateLabel}
          memoryPlace={memory.place}
          onClose={() => setDialog(null)}
          onSaved={refresh}
        />
      ) : null}

      <ConfirmDialog
        open={dialog === 'delete'}
        title={memoryDetail.deleteTitle(memory.title)}
        description={memoryDetail.deleteDescription}
        confirmLabel={memoryDetail.deleteConfirm}
        cancelLabel={folderDialogs.cancel}
        closeLabel={folderDialogs.close}
        pending={deleting}
        onConfirm={() => void handleDeleteMemory()}
        onClose={() => setDialog(null)}
      />

      <MediaLightbox
        items={orderedMedia}
        activeMediaId={initialPhotoId}
        memoryId={memory.id}
        folderId={memory.folder.id}
        folderName={folderName}
        isOwner={isOwner}
        allMediaHref={routes.memoryPhotos(memory.id)}
        onSelect={openLightbox}
        onClose={closeLightbox}
        onMutated={refresh}
        onLikeChange={refresh}
      />
    </div>
  )
}
