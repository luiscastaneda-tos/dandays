'use client'

import NextLink from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useTransition } from 'react'
import { Button } from '@/components/atoms/Button'
import { ClockIcon, FolderIcon } from '@/components/atoms/icons'
import { SearchInput } from '@/components/molecules/SearchInput'
import { routes } from '@/lib/routes'
import { memoriesCopy } from '@/features/memories/copy'
import { MEMORIES_SEARCH_MAX_LENGTH } from '@/features/memories/hooks/useMemoriesSearch'

const SEARCH_DEBOUNCE_MS = 300

type ActiveSearchMode = {
  value: string
  loading: boolean
  showMinCharsHint: boolean
  onChange: (value: string) => void
  onClear: () => void
}

type MemoriesHeaderBarProps = {
  activeTab: 'mine' | 'shared'
  activeView?: 'folders' | 'timeline'
  searchMode?: ActiveSearchMode
}

export function MemoriesHeaderBar({
  activeTab,
  activeView = 'folders',
  searchMode,
}: MemoriesHeaderBarProps) {
  const router = useRouter()
  const { root, search } = memoriesCopy
  const [draft, setDraft] = useState('')
  const [mobileSearching, setMobileSearching] = useState(false)
  const [isPending, startTransition] = useTransition()
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current)
      }
    }
  }, [])

  const isControlledSearch = searchMode !== undefined
  const value = isControlledSearch ? searchMode.value : draft
  const loading = isControlledSearch ? searchMode.loading : isPending
  const showMinCharsHint = isControlledSearch
    ? searchMode.showMinCharsHint
    : draft.trim().length === 1
  const mobileExpanded = isControlledSearch || mobileSearching

  function handleChange(nextValue: string) {
    const clamped = nextValue.slice(0, MEMORIES_SEARCH_MAX_LENGTH)
    if (isControlledSearch) {
      searchMode.onChange(clamped)
      return
    }
    setDraft(clamped)
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current)
    }
    const trimmed = clamped.trim()
    if (trimmed.length < 2) {
      return
    }
    const scopeParam = activeTab === 'shared' ? 'compartidos' : undefined
    timerRef.current = setTimeout(() => {
      startTransition(() => {
        router.replace(routes.memoriesSearch(trimmed, scopeParam), { scroll: false })
      })
    }, SEARCH_DEBOUNCE_MS)
  }

  function handleClear() {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current)
    }
    if (isControlledSearch) {
      searchMode.onClear()
    } else {
      setDraft('')
    }
    inputRef.current?.focus()
  }

  function handleCancelMobile() {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current)
    }
    setMobileSearching(false)
    if (isControlledSearch) {
      searchMode.onClear()
    } else {
      setDraft('')
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <h1
          className={`m-0 font-serif text-[32px] leading-[1.08] font-medium tracking-[-0.02em] text-ink md:block md:text-[38px] ${
            mobileExpanded ? 'hidden' : 'block'
          }`}
        >
          {root.title}
        </h1>

        <div className="flex flex-col gap-1.5 md:w-[300px]">
          <div className="flex items-center gap-2">
            <SearchInput
              ref={inputRef}
              size="sm"
              shape="pill"
              autoFocus={isControlledSearch}
              maxLength={MEMORIES_SEARCH_MAX_LENGTH}
              value={value}
              loading={loading}
              aria-label={search.placeholder}
              placeholder={search.placeholder}
              clearLabel={search.clear}
              onFocus={() => setMobileSearching(true)}
              onChange={(event) => handleChange(event.target.value)}
              onClear={handleClear}
              onKeyDown={(event) => {
                if (event.key === 'Escape' && value.length > 0) {
                  event.preventDefault()
                  handleClear()
                }
              }}
            />
            {mobileExpanded ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleCancelMobile}
                className="shrink-0 px-2 md:hidden"
              >
                {search.cancel}
              </Button>
            ) : null}
          </div>

          {showMinCharsHint ? (
            <p className="m-0 pl-2 text-xs text-muted">{search.minCharsHint}</p>
          ) : null}
        </div>
      </div>

      {isControlledSearch ? null : (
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
      )}
    </div>
  )
}
