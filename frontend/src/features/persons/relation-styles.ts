import type { PersonRelationGroupKey } from '@/lib/person-relations'

export type RelationGroupStyle = {
  stroke: string
  dotClass: string
  pillClass: string
  ringClass: string
}

export const RELATION_GROUP_STYLES: Readonly<Record<PersonRelationGroupKey, RelationGroupStyle>> = {
  family: {
    stroke: 'var(--color-primary)',
    dotClass: 'bg-primary',
    pillClass: 'bg-primary-soft text-primary-strong',
    ringClass: 'ring-primary/50',
  },
  work_school: {
    stroke: '#2563eb',
    dotClass: 'bg-[#2563eb]',
    pillClass: 'bg-avatar-sky text-avatar-sky-ink',
    ringClass: 'ring-[#2563eb]/45',
  },
  friends: {
    stroke: 'var(--color-success)',
    dotClass: 'bg-success',
    pillClass: 'bg-success-soft text-success',
    ringClass: 'ring-success/50',
  },
  pets: {
    stroke: '#b45309',
    dotClass: 'bg-[#b45309]',
    pillClass: 'bg-warning-soft text-warning',
    ringClass: 'ring-[#b45309]/45',
  },
}
