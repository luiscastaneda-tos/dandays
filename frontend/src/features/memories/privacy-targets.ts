import type { GrantTargetItem } from '@/features/memories/types'

export function targetKey(target: GrantTargetItem): string {
  return `${target.type}:${target.id}`
}

export function targetDisplayLabel(target: GrantTargetItem): string {
  return target.type === 'person' ? target.displayName : `#${target.name}`
}
