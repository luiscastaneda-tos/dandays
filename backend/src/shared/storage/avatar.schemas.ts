import { z } from 'zod'
import { AVATAR_CONTENT_TYPES, AVATAR_MAX_BYTES, AVATAR_PATH_MAX_LENGTH } from './avatar'

export const avatarPathSchema = z.string().max(AVATAR_PATH_MAX_LENGTH).nullable().optional().meta({
  description:
    'Path returned by the avatar-upload endpoint after uploading the image. Omit it or send null for no avatar.',
})

export const avatarUploadBodySchema = z.object({
  contentType: z.enum(AVATAR_CONTENT_TYPES),
  sizeBytes: z
    .number()
    .int()
    .min(1, 'The image is empty. Choose another one.')
    .max(AVATAR_MAX_BYTES, 'The image is larger than 5 MB. Choose a smaller one.'),
})

export const avatarUploadSchema = z
  .object({
    path: z.string().meta({ description: 'Send it as avatarPath after uploading the image.' }),
    uploadUrl: z.url().meta({ description: 'Signed URL to upload the image directly to storage.' }),
    token: z.string().meta({ description: 'Token for uploadToSignedUrl of supabase-js.' }),
  })
  .meta({ description: 'Where to upload the avatar from the browser.' })
