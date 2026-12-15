'use client'

import NextLink from 'next/link'
import { ClockIcon, FolderIcon } from '@/components/atoms/icons'
import { SearchInput } from '@/components/molecules/SearchInput'
import { routes } from '@/lib/routes'
import { memoriesCopy } from '@/features/memories/copy'

type MemoriesHeaderBarProps = {
  activeTab: 'mine' | 'shared'
  activeView?: 'folders' | 'timeline'
}

export function MemoriesHeaderBar({ activeTab, activeView = 'folders' }: MemoriesHeaderBarProps) {
  const { root } = memoriesCopy

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <h1 className="m-0 font-serif text-[32px] leading-[1.08] font-medium tracking-[-0.02em] text-ink md:text-[38px]">
          {root.title}
        </h1>

        <SearchInput
          size="sm"
          shape="pill"
          disabled
          title={root.searchSoon}
          aria-label={root.searchPlaceholder}
          placeholder={`${root.searchPlaceholder} · ${root.searchSoon}`}
          containerClassName="md:max-w-[290px]"
        />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <nav
          aria-label={root.title}
          className="inline-flex items-center rounded-full border border-line-soft bg-surface p-1"
        >
          <NextLink
            href={routes.memories}
            aria-current={activeTab === 'mine' ? 'page' : undefined}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
              activeTab === 'mine'
                ? 'bg-primary text-on-primary'
                : 'text-ink-soft hover:bg-surface-hover hover:text-ink'
            }`}
          >
            {root.tabs.mine}
          </NextLink>
          <NextLink
            href={routes.sharedMemories}
            aria-current={activeTab === 'shared' ? 'page' : undefined}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
              activeTab === 'shared'
                ? 'bg-primary text-on-primary'
                : 'text-ink-soft hover:bg-surface-hover hover:text-ink'
            }`}
          >
            <span className="hidden sm:inline">{root.tabs.shared}</span>
            <span className="sm:hidden">{root.tabs.sharedShort}</span>
          </NextLink>
        </nav>

        {activeTab === 'mine' ? (
          <div className="inline-flex items-center rounded-full border border-line-soft bg-surface p-1">
            <NextLink
              href={routes.memories}
              aria-current={activeView === 'folders' ? 'page' : undefined}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                activeView === 'folders'
                  ? 'bg-primary text-on-primary'
                  : 'text-ink-soft hover:bg-surface-hover hover:text-ink'
              }`}
            >
              <FolderIcon size={14} />
              {root.views.folders}
            </NextLink>
            <NextLink
              href={`${routes.memories}?vista=tiempo`}
              aria-current={activeView === 'timeline' ? 'page' : undefined}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                activeView === 'timeline'
                  ? 'bg-primary text-on-primary'
                  : 'text-ink-soft hover:bg-surface-hover hover:text-ink'
              }`}
            >
              <ClockIcon size={14} />
              {root.views.timeline}
            </NextLink>
          </div>
        ) : null}
      </div>
    </div>
  )
}
