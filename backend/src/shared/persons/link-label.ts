export interface PersonLabelSource {
  readonly relationship: string | null
  readonly nickname: string | null
}

export function computeTheirLabel(
  person: PersonLabelSource,
  recipientDisplayName: string | null,
): string | null {
  if (person.relationship !== null && person.relationship.trim() !== '') {
    return person.relationship.trim()
  }
  if (person.nickname === null || person.nickname.trim() === '') {
    return null
  }
  const normalizedNickname = person.nickname.trim()
  if (
    recipientDisplayName !== null &&
    normalizedNickname.toLowerCase() === recipientDisplayName.trim().toLowerCase()
  ) {
    return null
  }
  return normalizedNickname
}
