'use client'

import { MemoriesHeaderBar } from '@/features/memories/components/MemoriesHeaderBar'
import { MemoriesSearchResults } from '@/features/memories/components/MemoriesSearchResults'
import { useMemoriesSearch } from '@/features/memories/hooks/useMemoriesSearch'
import type { SearchResponseData, SearchScope } from '@/features/memories/types'

type MemoriesSearchPageViewProps = {
  initialQuery: string
  initialScope: SearchScope
  initialStatus: 'ok' | 'error'
  initialData: SearchResponseData | null
}

export function MemoriesSearchPageView({
  initialQuery,
  initialScope,
  initialStatus,
  initialData,
}: MemoriesSearchPageViewProps) {
  const {
    inputValue,
    state,
    isBusy,
    showMinCharsHint,
    handleInputChange,
    handleScopeChange,
    handleClear,
    handleRetry,
    handleLoadMore,
  } = useMemoriesSearch({
    initialQuery,
    initialScope,
    initialStatus,
    initialData,
  })

  return (
    <div className="flex flex-1 flex-col gap-5 pb-16 md:pb-4">
      <MemoriesHeaderBar
        activeTab={state.activeScope === 'shared' ? 'shared' : 'mine'}
        searchMode={{
          value: inputValue,
          loading: isBusy,
          showMinCharsHint,
          onChange: handleInputChange,
          onClear: handleClear,
        }}
      />

      <MemoriesSearchResults
        query={state.activeQuery}
        scope={state.activeScope}
        status={state.status}
        refining={state.refining}
        loadingMore={state.loadingMore}
        data={state.data}
        onScopeChange={handleScopeChange}
        onClear={handleClear}
        onRetry={handleRetry}
        onLoadMore={() => void handleLoadMore()}
      />
    </div>
  )
}
