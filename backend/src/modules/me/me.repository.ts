import type {
  CreateProfileResult,
  NewProfile,
  StoredProfile,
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
}
