import type { AvatarUploadRequest } from '../../shared/storage/avatar'
import type { SignedUpload } from '../../shared/storage/file-storage'
import type {
  Me,
  MeService,
  UpdatePrivacyInput,
  UpdateProfileInput,
  UsernameAvailability,
  UserPrivacy,
} from './me.service'

export interface OnboardingBody {
  readonly username: string
  readonly displayName: string
  readonly avatarPath?: string | null | undefined
}

export interface UpdateMeBody {
  readonly displayName?: string | undefined
  readonly username?: string | undefined
  readonly avatarPath?: string | null | undefined
}

export class MeController {
  constructor(private readonly service: MeService) {}

  getMe = (userId: string, email: string | null): Promise<Me> => this.service.getMe(userId, email)

  completeOnboarding = (userId: string, email: string | null, body: OnboardingBody): Promise<Me> =>
    this.service.completeOnboarding(userId, email, {
      username: body.username,
      displayName: body.displayName,
      avatarPath: body.avatarPath ?? null,
    })

  updateMe = (userId: string, body: UpdateMeBody): Promise<Me> => {
    const input: UpdateProfileInput = {
      ...(body.displayName !== undefined ? { displayName: body.displayName } : {}),
      ...(body.username !== undefined ? { username: body.username } : {}),
      ...(body.avatarPath !== undefined ? { avatarPath: body.avatarPath } : {}),
    }
    return this.service.updateProfile(userId, input)
  }

  getUsernameAvailability = (username: string): Promise<UsernameAvailability> =>
    this.service.getUsernameAvailability(username)

  createAvatarUpload = (userId: string, body: AvatarUploadRequest): Promise<SignedUpload> =>
    this.service.createAvatarUpload(userId, body)

  getPrivacy = (userId: string): Promise<UserPrivacy> => this.service.getPrivacy(userId)

  updatePrivacy = (userId: string, body: UpdatePrivacyInput): Promise<UserPrivacy> =>
    this.service.updatePrivacy(userId, body)
}
