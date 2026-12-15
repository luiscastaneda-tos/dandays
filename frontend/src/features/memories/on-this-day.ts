import type { OnThisDayItem } from '@/features/memories/types'

export type OnThisDayYearGroup = {
  yearsAgo: number
  items: OnThisDayItem[]
}

export function groupOnThisDayByYear(items: readonly OnThisDayItem[]): OnThisDayYearGroup[] {
  const groups: OnThisDayYearGroup[] = []
  for (const item of items) {
    const existing = groups.find((group) => group.yearsAgo === item.yearsAgo)
    if (existing === undefined) {
      groups.push({ yearsAgo: item.yearsAgo, items: [item] })
    } else {
      existing.items.push(item)
    }
  }
  return groups.sort((a, b) => a.yearsAgo - b.yearsAgo)
}
