import type {
  CreateProfileResult,
  NewProfile,
  StoredPrivacy,
  StoredProfile,
  UpdatePrivacyChanges,
  UpdateProfileChanges,
  UpdateProfileResult,
} from './me.service'

export interface MeRepository {
  findProfile(userId: string): Promise<StoredProfile | null>
  isUsernameTaken(username: string): Promise<boolean>
  findExistingUsernames(usernames: readonly string[]): Promise<ReadonlySet<string>>
  createProfile(profile: NewProfile): Promise<CreateProfileResult>
  updateProfile(userId: string, changes: UpdateProfileChanges): Promise<UpdateProfileResult>
  updateEmailHash(userId: string, emailHash: string): Promise<void>
  findPrivacy(userId: string): Promise<StoredPrivacy | null>
  updatePrivacy(userId: string, changes: UpdatePrivacyChanges): Promise<StoredPrivacy | null>
}
