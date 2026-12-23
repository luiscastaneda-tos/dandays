export const PERSON_RELATION_FORMS = ['f', 'm', 'n'] as const
export type PersonRelationFormValue = (typeof PERSON_RELATION_FORMS)[number]

export const PERSON_RELATION_GROUPS = ['family', 'work_school', 'friends', 'pets'] as const
export type PersonRelationGroup = (typeof PERSON_RELATION_GROUPS)[number]

export const PERSON_RELATION_KINDS = [
  'parent',
  'child',
  'sibling',
  'grandparent',
  'grandchild',
  'uncle_aunt',
  'nephew_niece',
  'cousin',
  'partner',
  'spouse',
  'in_law_parent',
  'in_law_child',
  'in_law_sibling',
  'godparent',
  'godchild',
  'boss',
  'subordinate',
  'coworker',
  'teacher',
  'student',
  'coach',
  'trainee',
  'friend',
  'acquaintance',
  'pet',
  'pet_owner',
] as const

export type PersonRelationKind = (typeof PERSON_RELATION_KINDS)[number]

interface RelationMeta {
  readonly group: PersonRelationGroup
  readonly inverse: PersonRelationKind
  readonly order: number
}

const RELATION_META: Readonly<Record<PersonRelationKind, RelationMeta>> = {
  parent: { group: 'family', inverse: 'child', order: 1 },
  child: { group: 'family', inverse: 'parent', order: 2 },
  sibling: { group: 'family', inverse: 'sibling', order: 3 },
  grandparent: { group: 'family', inverse: 'grandchild', order: 4 },
  grandchild: { group: 'family', inverse: 'grandparent', order: 5 },
  uncle_aunt: { group: 'family', inverse: 'nephew_niece', order: 6 },
  nephew_niece: { group: 'family', inverse: 'uncle_aunt', order: 7 },
  cousin: { group: 'family', inverse: 'cousin', order: 8 },
  partner: { group: 'family', inverse: 'partner', order: 9 },
  spouse: { group: 'family', inverse: 'spouse', order: 10 },
  in_law_parent: { group: 'family', inverse: 'in_law_child', order: 11 },
  in_law_child: { group: 'family', inverse: 'in_law_parent', order: 12 },
  in_law_sibling: { group: 'family', inverse: 'in_law_sibling', order: 13 },
  godparent: { group: 'family', inverse: 'godchild', order: 14 },
  godchild: { group: 'family', inverse: 'godparent', order: 15 },
  boss: { group: 'work_school', inverse: 'subordinate', order: 16 },
  subordinate: { group: 'work_school', inverse: 'boss', order: 17 },
  coworker: { group: 'work_school', inverse: 'coworker', order: 18 },
  teacher: { group: 'work_school', inverse: 'student', order: 19 },
  student: { group: 'work_school', inverse: 'teacher', order: 20 },
  coach: { group: 'work_school', inverse: 'trainee', order: 21 },
  trainee: { group: 'work_school', inverse: 'coach', order: 22 },
  friend: { group: 'friends', inverse: 'friend', order: 23 },
  acquaintance: { group: 'friends', inverse: 'acquaintance', order: 24 },
  pet: { group: 'pets', inverse: 'pet_owner', order: 25 },
  pet_owner: { group: 'pets', inverse: 'pet', order: 26 },
}

const KIND_SET = new Set<string>(PERSON_RELATION_KINDS)

export function isPersonRelationKind(value: string): value is PersonRelationKind {
  return KIND_SET.has(value)
}

export function inverseRelationKind(kind: PersonRelationKind): PersonRelationKind {
  return RELATION_META[kind].inverse
}

export function relationSortOrder(kind: PersonRelationKind): number {
  return RELATION_META[kind].order
}
