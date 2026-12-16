import type { EmailHasher } from '../../shared/crypto/email-hash'
import type { PlanEntitlements } from '../../shared/entitlements/plan-entitlements'
import { AppError } from '../../shared/errors/app-error'
import { logger, serializeError } from '../../shared/logger/logger'
import {
  assertValidAvatarSize,
  AVATAR_READ_URL_TTL_SECONDS,
  type AvatarUploadRequest,
  buildAvatarPath,
  isAvatarPathInPrefix,
  userAvatarPrefix,
} from '../../shared/storage/avatar'
import type { FileStorage, SignedUpload } from '../../shared/storage/file-storage'
import { USERNAME_MAX_LENGTH, USERNAME_MIN_LENGTH } from '../../shared/validation/username'
import type { MeRepository } from './me.repository'

export const DEFAULT_PLAN_KEY = 'free'

const MAX_SUGGESTIONS = 3
const SUGGESTION_SUFFIXES = [
  '.m',
  '_',
  '95',
  '07',
  '.a',
  '24',
  '_1',
  '.r',
  '88',
  '12',
  '_01',
  '99',
] as const
const ALLOWED_USERNAME_CHARS = /^[a-z0-9._]+$/

function isValidCandidate(value: string): boolean {
  if (value.length < USERNAME_MIN_LENGTH || value.length > USERNAME_MAX_LENGTH) {
    return false
  }
  if (!ALLOWED_USERNAME_CHARS.test(value)) {
    return false
  }
  if (value.startsWith('.') || value.endsWith('.') || value.includes('..')) {
    return false
  }
  return true
}

function buildSuggestionCandidates(base: string): string[] {
  const seen = new Set<string>()
  const result: string[] = []
  for (const suffix of SUGGESTION_SUFFIXES) {
    const maxBaseLength = USERNAME_MAX_LENGTH - suffix.length
    let trimmedBase = base.slice(0, Math.max(1, maxBaseLength))
    if (suffix.startsWith('.')) {
      trimmedBase = trimmedBase.replace(/\.+$/, '')
    }
    const candidate = `${trimmedBase}${suffix}`
    if (candidate === base || seen.has(candidate) || !isValidCandidate(candidate)) {
      continue
    }
    seen.add(candidate)
    result.push(candidate)
  }
  return result
}

export interface PlanSummary {
  readonly key: string
  readonly name: string
}

export interface StoredProfile {
  readonly id: string
  readonly username: string
  readonly displayName: string
  readonly avatarPath: string | null
  readonly emailHash: string | null
  readonly createdAt: string
  readonly account: {
    readonly id: string
    readonly name: string
    readonly plan: PlanSummary
  }
}

export interface NewProfile {
  readonly userId: string
  readonly username: string
  readonly displayName: string
  readonly avatarPath: string | null
  readonly emailHash: string | null
  readonly accountName: string
  readonly planKey: string
}

export type CreateProfileResult =
  | { readonly status: 'created'; readonly profile: StoredProfile }
  | { readonly status: 'username_taken' }
  | { readonly status: 'already_onboarded' }

export interface UpdateProfileInput {
  readonly displayName?: string
  readonly username?: string
  readonly avatarPath?: string | null
}

export interface UpdateProfileChanges {
  readonly displayName?: string
  readonly username?: string
  readonly avatarPath?: string | null
}

export type UpdateProfileResult =
  | {
      readonly status: 'updated'
      readonly profile: StoredProfile
      readonly previousAvatarPath: string | null
    }
  | { readonly status: 'username_taken' }
  | { readonly status: 'not_found' }

export interface UsernameAvailability {
  readonly available: boolean
  readonly suggestions: readonly string[]
}

export type FindableBy = 'name_or_username' | 'username_only'

export type LinkRequestsPolicy = 'anyone' | 'nobody'

export interface StoredPrivacy {
  readonly discoverableBy: FindableBy
  readonly acceptsLinkRequests: boolean
  readonly showNetwork: boolean
  readonly pendingIncomingRequests: number
}

export interface UserPrivacy {
  readonly findableBy: FindableBy
  readonly linkRequests: LinkRequestsPolicy
  readonly showNetwork: boolean
  readonly pendingIncomingRequests: number
}

export interface UpdatePrivacyInput {
  readonly findableBy?: FindableBy | undefined
  readonly linkRequests?: LinkRequestsPolicy | undefined
  readonly showNetwork?: boolean | undefined
}

export interface UpdatePrivacyChanges {
  readonly discoverableBy?: FindableBy
  readonly acceptsLinkRequests?: boolean
  readonly showNetwork?: boolean
}

export interface Me {
  readonly id: string
  readonly username: string
  readonly displayName: string
  readonly avatarUrl: string | null
  readonly createdAt: string
  readonly account: {
    readonly id: string
    readonly name: string
    readonly plan: PlanSummary
    readonly storage: {
      readonly usedBytes: number
      readonly limitBytes: number
    }
  }
}

export interface OnboardingInput {
  readonly username: string
  readonly displayName: string
  readonly avatarPath: string | null
}

export class MeService {
  constructor(
    private readonly repository: MeRepository,
    private readonly avatars: FileStorage,
    private readonly plan: PlanEntitlements,
    private readonly emailHasher: EmailHasher,
  ) {}

  async getMe(userId: string, email: string | null): Promise<Me> {
    const profile = await this.repository.findProfile(userId)
    if (profile === null) {
      throw new AppError('ONBOARDING_REQUIRED')
    }
    if (email !== null) {
      const expectedHash = this.emailHasher.hash(email)
      if (profile.emailHash !== expectedHash) {
        await this.repository.updateEmailHash(userId, expectedHash)
      }
    }
    return this.toMe(profile)
  }

  async completeOnboarding(
    userId: string,
    email: string | null,
    input: OnboardingInput,
  ): Promise<Me> {
    this.assertAvatarOwnership(userId, input.avatarPath)
    const result = await this.repository.createProfile({
      userId,
      username: input.username,
      displayName: input.displayName,
      avatarPath: input.avatarPath,
      emailHash: email === null ? null : this.emailHasher.hash(email),
      accountName: input.displayName,
      planKey: DEFAULT_PLAN_KEY,
    })
    switch (result.status) {
      case 'created':
        return this.toMe(result.profile)
      case 'username_taken':
        throw new AppError('USERNAME_TAKEN', { username: input.username })
      case 'already_onboarded':
        throw new AppError('ALREADY_ONBOARDED')
    }
  }

  async updateProfile(userId: string, input: UpdateProfileInput): Promise<Me> {
    if (
      input.displayName === undefined &&
      input.username === undefined &&
      input.avatarPath === undefined
    ) {
      throw new AppError('VALIDATION_ERROR', {
        fields: [{ field: 'body', message: 'Send at least one field to update.' }],
      })
    }
    if (input.avatarPath !== undefined) {
      this.assertAvatarOwnership(userId, input.avatarPath)
    }

    const current = await this.repository.findProfile(userId)
    if (current === null) {
      throw new AppError('ONBOARDING_REQUIRED')
    }

    const nextUsername =
      input.username !== undefined && input.username !== current.username
        ? input.username
        : undefined
    if (nextUsername !== undefined) {
      const taken = await this.repository.isUsernameTaken(nextUsername)
      if (taken) {
        throw new AppError('USERNAME_TAKEN', { username: nextUsername })
      }
    }

    const changes: UpdateProfileChanges = {
      ...(input.displayName !== undefined ? { displayName: input.displayName } : {}),
      ...(nextUsername !== undefined ? { username: nextUsername } : {}),
      ...(input.avatarPath !== undefined ? { avatarPath: input.avatarPath } : {}),
    }

    const result = await this.repository.updateProfile(userId, changes)
    switch (result.status) {
      case 'not_found':
        throw new AppError('ONBOARDING_REQUIRED')
      case 'username_taken':
        throw new AppError('USERNAME_TAKEN', { username: input.username ?? current.username })
      case 'updated': {
        if (
          input.avatarPath !== undefined &&
          result.previousAvatarPath !== null &&
          result.previousAvatarPath !== input.avatarPath
        ) {
          await this.deletePreviousAvatar(result.previousAvatarPath, userId)
        }
        return this.toMe(result.profile)
      }
    }
  }

  async getUsernameAvailability(username: string): Promise<UsernameAvailability> {
    const taken = await this.repository.isUsernameTaken(username)
    if (!taken) {
      return { available: true, suggestions: [] }
    }
    const candidates = buildSuggestionCandidates(username)
    if (candidates.length === 0) {
      return { available: false, suggestions: [] }
    }
    const existing = await this.repository.findExistingUsernames(candidates)
    const suggestions = candidates
      .filter((candidate) => !existing.has(candidate))
      .slice(0, MAX_SUGGESTIONS)
    return { available: false, suggestions }
  }

  async createAvatarUpload(userId: string, request: AvatarUploadRequest): Promise<SignedUpload> {
    assertValidAvatarSize(request.sizeBytes)
    return await this.avatars.createSignedUploadUrl(
      buildAvatarPath(userAvatarPrefix(userId), request.contentType),
    )
  }

  async getPrivacy(userId: string): Promise<UserPrivacy> {
    const stored = await this.repository.findPrivacy(userId)
    if (stored === null) {
      throw new AppError('ONBOARDING_REQUIRED')
    }
    return this.toPrivacy(stored)
  }

  async updatePrivacy(userId: string, input: UpdatePrivacyInput): Promise<UserPrivacy> {
    if (
      input.findableBy === undefined &&
      input.linkRequests === undefined &&
      input.showNetwork === undefined
    ) {
      throw new AppError('VALIDATION_ERROR', {
        fields: [{ field: 'body', message: 'Send at least one field to update.' }],
      })
    }
    const changes: UpdatePrivacyChanges = {
      ...(input.findableBy !== undefined ? { discoverableBy: input.findableBy } : {}),
      ...(input.linkRequests !== undefined
        ? { acceptsLinkRequests: input.linkRequests === 'anyone' }
        : {}),
      ...(input.showNetwork !== undefined ? { showNetwork: input.showNetwork } : {}),
    }
    const updated = await this.repository.updatePrivacy(userId, changes)
    if (updated === null) {
      throw new AppError('ONBOARDING_REQUIRED')
    }
    return this.toPrivacy(updated)
  }

  private toPrivacy(stored: StoredPrivacy): UserPrivacy {
    return {
      findableBy: stored.discoverableBy,
      linkRequests: stored.acceptsLinkRequests ? 'anyone' : 'nobody',
      showNetwork: stored.showNetwork,
      pendingIncomingRequests: stored.pendingIncomingRequests,
    }
  }

  private assertAvatarOwnership(userId: string, avatarPath: string | null): void {
    if (avatarPath !== null && !isAvatarPathInPrefix(userAvatarPrefix(userId), avatarPath)) {
      throw new AppError('VALIDATION_ERROR', {
        fields: [
          {
            field: 'body.avatarPath',
            message:
              'This avatar does not belong to you. Upload it with POST /api/v1/me/avatar-upload and send the path it returns.',
          },
        ],
      })
    }
  }

  private async deletePreviousAvatar(path: string, userId: string): Promise<void> {
    try {
      await this.avatars.delete(path)
    } catch (error) {
      logger.warn('Failed to delete previous user avatar from storage', {
        userId,
        path,
        error: serializeError(error),
      })
    }
  }

  private async toMe(profile: StoredProfile): Promise<Me> {
    const [avatarUrl, storage] = await Promise.all([
      this.avatarUrlOf(profile.avatarPath),
      this.plan.usageOf(profile.account.id, 'storage_bytes'),
    ])
    return {
      id: profile.id,
      username: profile.username,
      displayName: profile.displayName,
      avatarUrl,
      createdAt: profile.createdAt,
      account: {
        id: profile.account.id,
        name: profile.account.name,
        plan: profile.account.plan,
        storage: { usedBytes: storage.used, limitBytes: storage.max },
      },
    }
  }

  private async avatarUrlOf(path: string | null): Promise<string | null> {
    if (path === null) {
      return null
    }
    return await this.avatars.createSignedReadUrl(path, AVATAR_READ_URL_TTL_SECONDS)
  }
}
