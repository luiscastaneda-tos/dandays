export type PersonRelationForm = 'f' | 'm' | 'n'
export type PersonRelationGroupKey = 'family' | 'work_school' | 'friends' | 'pets'

export type PersonRelationKind =
  | 'parent'
  | 'child'
  | 'sibling'
  | 'grandparent'
  | 'grandchild'
  | 'uncle_aunt'
  | 'nephew_niece'
  | 'cousin'
  | 'partner'
  | 'spouse'
  | 'in_law_parent'
  | 'in_law_child'
  | 'in_law_sibling'
  | 'godparent'
  | 'godchild'
  | 'boss'
  | 'subordinate'
  | 'coworker'
  | 'teacher'
  | 'student'
  | 'coach'
  | 'trainee'
  | 'friend'
  | 'acquaintance'
  | 'pet'
  | 'pet_owner'

export type PersonRelationOption = {
  readonly kind: PersonRelationKind
  readonly form: PersonRelationForm
  readonly label: string
}

export type PersonRelationDefinition = {
  readonly kind: PersonRelationKind
  readonly group: PersonRelationGroupKey
  readonly inverse: PersonRelationKind
  readonly forms: Readonly<Record<PersonRelationForm, string>>
  readonly singleForm?: boolean
}

export const PERSON_RELATION_GROUPS: readonly {
  readonly key: PersonRelationGroupKey
  readonly label: string
}[] = [
  { key: 'family', label: 'Familia' },
  { key: 'work_school', label: 'Trabajo y escuela' },
  { key: 'friends', label: 'Amistades' },
  { key: 'pets', label: 'Mascotas' },
]

export const PERSON_RELATION_CATALOG: readonly PersonRelationDefinition[] = [
  {
    kind: 'parent',
    group: 'family',
    inverse: 'child',
    forms: { f: 'Mamá', m: 'Papá', n: 'Mamá o papá' },
  },
  {
    kind: 'child',
    group: 'family',
    inverse: 'parent',
    forms: { f: 'Hija', m: 'Hijo', n: 'Hijo/a' },
  },
  {
    kind: 'sibling',
    group: 'family',
    inverse: 'sibling',
    forms: { f: 'Hermana', m: 'Hermano', n: 'Hermano/a' },
  },
  {
    kind: 'grandparent',
    group: 'family',
    inverse: 'grandchild',
    forms: { f: 'Abuela', m: 'Abuelo', n: 'Abuelo/a' },
  },
  {
    kind: 'grandchild',
    group: 'family',
    inverse: 'grandparent',
    forms: { f: 'Nieta', m: 'Nieto', n: 'Nieto/a' },
  },
  {
    kind: 'uncle_aunt',
    group: 'family',
    inverse: 'nephew_niece',
    forms: { f: 'Tía', m: 'Tío', n: 'Tío/a' },
  },
  {
    kind: 'nephew_niece',
    group: 'family',
    inverse: 'uncle_aunt',
    forms: { f: 'Sobrina', m: 'Sobrino', n: 'Sobrino/a' },
  },
  {
    kind: 'cousin',
    group: 'family',
    inverse: 'cousin',
    forms: { f: 'Prima', m: 'Primo', n: 'Primo/a' },
  },
  {
    kind: 'partner',
    group: 'family',
    inverse: 'partner',
    forms: { f: 'Pareja', m: 'Pareja', n: 'Pareja' },
    singleForm: true,
  },
  {
    kind: 'spouse',
    group: 'family',
    inverse: 'spouse',
    forms: { f: 'Esposa', m: 'Esposo', n: 'Esposo/a' },
  },
  {
    kind: 'in_law_parent',
    group: 'family',
    inverse: 'in_law_child',
    forms: { f: 'Suegra', m: 'Suegro', n: 'Suegro/a' },
  },
  {
    kind: 'in_law_child',
    group: 'family',
    inverse: 'in_law_parent',
    forms: { f: 'Nuera', m: 'Yerno', n: 'Nuera o yerno' },
  },
  {
    kind: 'in_law_sibling',
    group: 'family',
    inverse: 'in_law_sibling',
    forms: { f: 'Cuñada', m: 'Cuñado', n: 'Cuñado/a' },
  },
  {
    kind: 'godparent',
    group: 'family',
    inverse: 'godchild',
    forms: { f: 'Madrina', m: 'Padrino', n: 'Padrino o madrina' },
  },
  {
    kind: 'godchild',
    group: 'family',
    inverse: 'godparent',
    forms: { f: 'Ahijada', m: 'Ahijado', n: 'Ahijado/a' },
  },
  {
    kind: 'boss',
    group: 'work_school',
    inverse: 'subordinate',
    forms: { f: 'Jefa', m: 'Jefe', n: 'Jefe/a' },
  },
  {
    kind: 'subordinate',
    group: 'work_school',
    inverse: 'boss',
    forms: { f: 'Colaboradora', m: 'Colaborador', n: 'Colaborador/a' },
  },
  {
    kind: 'coworker',
    group: 'work_school',
    inverse: 'coworker',
    forms: { f: 'Compañera', m: 'Compañero', n: 'Compañero/a' },
  },
  {
    kind: 'teacher',
    group: 'work_school',
    inverse: 'student',
    forms: { f: 'Maestra', m: 'Maestro', n: 'Maestro/a' },
  },
  {
    kind: 'student',
    group: 'work_school',
    inverse: 'teacher',
    forms: { f: 'Alumna', m: 'Alumno', n: 'Alumno/a' },
  },
  {
    kind: 'coach',
    group: 'work_school',
    inverse: 'trainee',
    forms: { f: 'Coach', m: 'Coach', n: 'Coach' },
    singleForm: true,
  },
  {
    kind: 'trainee',
    group: 'work_school',
    inverse: 'coach',
    forms: { f: 'Jugadora', m: 'Jugador', n: 'Alumno/a' },
  },
  {
    kind: 'friend',
    group: 'friends',
    inverse: 'friend',
    forms: { f: 'Amiga', m: 'Amigo', n: 'Amigo/a' },
  },
  {
    kind: 'acquaintance',
    group: 'friends',
    inverse: 'acquaintance',
    forms: { f: 'Conocida', m: 'Conocido', n: 'Conocido/a' },
  },
  {
    kind: 'pet',
    group: 'pets',
    inverse: 'pet_owner',
    forms: { f: 'Mascota', m: 'Mascota', n: 'Mascota' },
    singleForm: true,
  },
  {
    kind: 'pet_owner',
    group: 'pets',
    inverse: 'pet',
    forms: { f: 'Dueña', m: 'Dueño', n: 'Dueño/a' },
  },
]

const DEFINITION_BY_KIND: Readonly<Record<PersonRelationKind, PersonRelationDefinition>> =
  Object.fromEntries(PERSON_RELATION_CATALOG.map((item) => [item.kind, item])) as Readonly<
    Record<PersonRelationKind, PersonRelationDefinition>
  >

export function getRelationDefinition(kind: PersonRelationKind): PersonRelationDefinition {
  return DEFINITION_BY_KIND[kind]
}

export function getRelationLabel(kind: PersonRelationKind, form: PersonRelationForm): string {
  return DEFINITION_BY_KIND[kind].forms[form]
}

export function getInverseRelationLabel(
  kind: PersonRelationKind,
  inverseForm: PersonRelationForm,
): string {
  const inverseKind = DEFINITION_BY_KIND[kind].inverse
  return DEFINITION_BY_KIND[inverseKind].forms[inverseForm]
}

export function getRelationPickerChips(group: PersonRelationGroupKey): PersonRelationOption[] {
  const items = PERSON_RELATION_CATALOG.filter((item) => item.group === group)
  const options: PersonRelationOption[] = []
  for (const item of items) {
    if (item.singleForm === true) {
      options.push({ kind: item.kind, form: 'n', label: item.forms.n })
    } else {
      options.push({ kind: item.kind, form: 'f', label: item.forms.f })
      options.push({ kind: item.kind, form: 'm', label: item.forms.m })
    }
  }
  return options
}
