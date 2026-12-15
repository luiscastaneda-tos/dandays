'use client'

import NextLink from 'next/link'
import { useState, useTransition } from 'react'
import { Button } from '@/components/atoms/Button'
import { Chip } from '@/components/atoms/Chip'
import {
  ArrowRightIcon,
  ClockIcon,
  FolderIcon,
  PhotoIcon,
  PlusIcon,
} from '@/components/atoms/icons'
import { ButtonLink } from '@/components/atoms/Link'
import { DashboardCard } from '@/components/molecules/DashboardCard'
import { RetryPanel } from '@/components/molecules/RetryPanel'
import { formatBirthdayFull } from '@/lib/format-date'
import { routes } from '@/lib/routes'
import { showAnotherOnThisDayAction } from '@/features/memories/actions'
import { CoverArt } from '@/features/memories/components/CoverArt'
import { memoriesCopy } from '@/features/memories/copy'
import { groupOnThisDayByYear } from '@/features/memories/on-this-day'
import type { OnThisDayData, OnThisDayItem } from '@/features/memories/types'
import { useToast } from '@/providers/ToastProvider'

const TITLE_ID = 'today-on-this-day-title'

function FeaturedMemory({ item }: { item: OnThisDayItem }) {
  const { onThisDay } = memoriesCopy
  const { card } = item
  const files = card.counts.photos + card.counts.videos + card.counts.audios
  const dateLabel = formatBirthdayFull(card.happenedAt)

  return (
    <article className="grid grid-cols-1 gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <NextLink
        href={routes.memoryDetail(card.id)}
        tabIndex={-1}
        aria-hidden="true"
        className="relative block overflow-hidden rounded-2xl"
      >
        <CoverArt
          src={card.cover?.url ?? null}
          alt=""
          seed={card.id}
          className="aspect-[4/3] w-full"
        />
        {files > 0 ? (
          <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-surface/90 px-2.5 py-1 text-xs font-medium text-ink">
            <PhotoIcon size={13} />
            {onThisDay.files(files)}
          </span>
        ) : null}
      </NextLink>

      <div className="flex min-w-0 flex-col gap-3">
        <p className="m-0 text-xs font-medium text-muted">
          {dateLabel !== null ? `${dateLabel} · ` : ''}
          {onThisDay.yearsAgoLower(item.yearsAgo)}
        </p>
        <h3 className="m-0 font-serif text-[28px] leading-tight font-medium tracking-[-0.02em] text-ink sm:text-[32px]">
          <NextLink
            href={routes.memoryDetail(card.id)}
            className="hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {card.title}
          </NextLink>
        </h3>
        {card.excerpt !== null ? (
          <p className="m-0 line-clamp-4 text-[15px] leading-relaxed text-ink-soft">
            {card.excerpt}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
          {item.isMine ? null : <span>{onThisDay.fromOwner(item.owner.displayName)}</span>}
          {item.isMine && card.folder.path !== null ? (
            <span className="inline-flex items-center gap-1.5">
              <FolderIcon size={13} />
              {card.folder.path}
            </span>
          ) : null}
        </div>
        <ButtonLink
          href={routes.memoryDetail(card.id)}
          variant="secondary"
          size="sm"
          className="self-start"
        >
          {onThisDay.openMemory}
          <ArrowRightIcon size={15} />
        </ButtonLink>
      </div>
    </article>
  )
}

function EmptyOnThisDay({ reason }: { reason: OnThisDayData['emptyReason'] }) {
  const { onThisDay } = memoriesCopy
  const onlyThisYear = reason === 'only_this_year'
  return (
    <div className="flex flex-col items-start gap-2 rounded-2xl bg-canvas px-5 py-6">
      <p className="m-0 font-serif text-xl font-medium text-ink">
        {onlyThisYear ? onThisDay.onlyThisYearTitle : onThisDay.noMemoriesTitle}
      </p>
      <p className="m-0 max-w-prose text-sm text-muted">
        {onlyThisYear ? onThisDay.onlyThisYearDescription : onThisDay.noMemoriesDescription}
      </p>
      <ButtonLink href={routes.memories} size="sm" className="mt-1">
        <PlusIcon size={15} />
        {onThisDay.createMemory}
      </ButtonLink>
    </div>
  )
}

export function OnThisDayCard({
  initialData,
  today,
}: {
  initialData: OnThisDayData | null
  today: string
}) {
  const toast = useToast()
  const { onThisDay } = memoriesCopy
  const [override, setOverride] = useState<OnThisDayData | null>(null)
  const [selectedYearsAgo, setSelectedYearsAgo] = useState<number | null>(null)
  const [pending, startTransition] = useTransition()

  const data = override ?? initialData
  const groups = data === null ? [] : groupOnThisDayByYear(data.items)
  const activeGroup =
    groups.find((group) => group.yearsAgo === selectedYearsAgo) ?? groups[0] ?? null
  const featured = activeGroup?.items[0] ?? null
  const othersThatYear = activeGroup === null ? 0 : activeGroup.items.length - 1

  function showAnother() {
    if (featured === null) {
      return
    }
    startTransition(async () => {
      const res = await showAnotherOnThisDayAction({ date: today, excludeId: featured.card.id })
      if (!res.ok) {
        toast.error(res.error.message)
        return
      }
      setOverride(res.data)
      setSelectedYearsAgo(null)
    })
  }

  const yearChips =
    groups.length > 1 ? (
      <div role="group" aria-label={onThisDay.yearsLabel} className="flex flex-wrap gap-1.5">
        {groups.map((group) => (
          <Chip
            key={group.yearsAgo}
            size="sm"
            selected={group === activeGroup}
            aria-pressed={group === activeGroup}
            onClick={() => setSelectedYearsAgo(group.yearsAgo)}
          >
            {onThisDay.yearsAgo(group.yearsAgo)}
          </Chip>
        ))}
      </div>
    ) : null

  return (
    <DashboardCard
      id={TITLE_ID}
      icon={<ClockIcon size={15} />}
      title={onThisDay.title}
      action={yearChips}
    >
      {data === null ? (
        <RetryPanel message={onThisDay.loadError} retryLabel={onThisDay.retry} />
      ) : featured === null ? (
        <EmptyOnThisDay reason={data.emptyReason} />
      ) : (
        <div className="flex flex-col gap-4">
          {data.match === 'week' || data.match === 'random' ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-canvas px-4 py-2.5">
              <p className="m-0 text-sm text-ink-soft">
                {data.match === 'week' ? onThisDay.weekNotice : onThisDay.randomNotice}
              </p>
              {data.match === 'random' ? (
                <Button variant="ghost" size="sm" loading={pending} onClick={showAnother}>
                  {onThisDay.showAnother}
                </Button>
              ) : null}
            </div>
          ) : null}
          <FeaturedMemory item={featured} />
          {othersThatYear > 0 && activeGroup !== null ? (
            <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 border-t border-divider-soft p-0 pt-3 text-sm">
              <li className="text-muted">{onThisDay.moreThatYear(othersThatYear)}</li>
              {activeGroup.items.slice(1).map((item) => (
                <li key={item.card.id}>
                  <NextLink
                    href={routes.memoryDetail(item.card.id)}
                    className="font-medium text-primary hover:underline"
                  >
                    {item.card.title}
                  </NextLink>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      )}
    </DashboardCard>
  )
}
