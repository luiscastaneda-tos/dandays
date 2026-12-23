import { useEffect, useState } from 'react'
import { searchShareTargetsAction } from '@/features/memories/social-actions'
import type { ShareCandidate } from '@/features/memories/types'

export function useShareTargetSearch(open: boolean) {
  const [searchQuery, setSearchQuery] = useState('')
  const [candidates, setCandidates] = useState<ShareCandidate[]>([])

  useEffect(() => {
    if (!open) {
      return
    }
    let cancelled = false
    const timer = window.setTimeout(() => {
      void searchShareTargetsAction(searchQuery).then((res) => {
        if (!cancelled && res.ok) {
          setCandidates(res.data)
        }
      })
    }, 180)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [open, searchQuery])

  return { searchQuery, setSearchQuery, candidates }
}
