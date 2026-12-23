import type { FieldErrors } from '@/lib/action-result'
import { personsCopy } from '@/features/persons/copy'

const { validation } = personsCopy

const messageByApiField: Partial<Record<string, { field: string; message: string }>> = {
  fullName: { field: 'fullName', message: validation.fullNameOrNicknameRequired },
  nickname: { field: 'nickname', message: validation.fullNameOrNicknameRequired },
  relationship: { field: 'relationship', message: validation.relationshipTooLong },
  birthday: { field: 'birthday', message: validation.birthdayInvalid },
  phone: { field: 'phone', message: validation.phoneInvalid },
  email: { field: 'email', message: validation.emailInvalid },
  avatarPath: { field: 'avatar', message: validation.avatarInvalid },
  name: { field: 'name', message: validation.tagTooLong },
}

export function toPersonFieldErrors(invalidFields: string[]): FieldErrors | undefined {
  const fieldErrors: FieldErrors = {}
  for (const apiField of invalidFields) {
    const mapped = messageByApiField[apiField]
    if (mapped !== undefined) {
      fieldErrors[mapped.field] = [mapped.message]
    }
  }
  return Object.keys(fieldErrors).length === 0 ? undefined : fieldErrors
}
