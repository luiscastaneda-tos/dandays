import { parseFormData, type ActionResult, type FormActionState } from '@/lib/action-result'
import { hasSelectedFile, uploadPreparedAvatar } from '@/lib/avatar-upload'
import { createProfileAction, requestAvatarUploadAction } from '@/features/profile/actions'
import { profileCopy } from '@/features/profile/copy'
import { createProfileSchema } from '@/features/profile/schemas'

const { validation, errors } = profileCopy

const avatarMessages = {
  type: validation.avatarType,
  size: validation.avatarSize,
  invalid: validation.avatarInvalid,
  uploadFailed: errors.uploadFailed,
}

function textField(formData: FormData, name: string): string {
  const value = formData.get(name)
  return typeof value === 'string' ? value : ''
}

export async function submitOnboarding(
  previous: FormActionState<null>,
  formData: FormData,
): Promise<ActionResult<null>> {
  const payload = new FormData()
  payload.set('username', textField(formData, 'username'))
  payload.set('displayName', textField(formData, 'displayName'))

  const parsedProfile = parseFormData(payload, createProfileSchema)
  if (!parsedProfile.ok) {
    return parsedProfile.result
  }

  const avatar = formData.get('avatar')
  if (hasSelectedFile(avatar)) {
    const uploaded = await uploadPreparedAvatar(avatar, requestAvatarUploadAction, avatarMessages)
    if (!uploaded.ok) {
      return uploaded
    }
    payload.set('avatarPath', uploaded.data)
  }

  return createProfileAction(previous, payload)
}
