import { beforeEach, describe, expect, it } from 'vitest'
import { createEmailHasher } from '../../shared/crypto/email-hash'
import type { LimitKey } from '../../shared/entitlements/entitlement-keys'
import type {
  Entitlements,
  EntitlementsProvider,
} from '../../shared/entitlements/entitlements-provider'
import { PlanEntitlements } from '../../shared/entitlements/plan-entitlements'
import { AppError } from '../../shared/errors/app-error'
import type { ErrorCode } from '../../shared/errors/error-catalog'
import { AVATAR_MAX_BYTES, AVATAR_READ_URL_TTL_SECONDS } from '../../shared/storage/avatar'
import type { FileStorage, SignedUpload } from '../../shared/storage/file-storage'
import type { MeRepository } from './me.repository'
import {
  type CreateProfileResult,
  DEFAULT_PLAN_KEY,
  MeService,
  type NewProfile,
  type StoredPrivacy,
  type StoredProfile,
  type UpdatePrivacyChanges,
  type UpdateProfileChanges,
  type UpdateProfileResult,
} from './me.service'

const USER_ID = '6f1c2b8e-3d4a-4f5b-9c6d-7e8f9a0b1c2d'
const OTHER_USER_ID = '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d'
const AVATAR_FILE = '9b2f6c1e-5a3d-4e7f-8b9c-0d1e2f3a4b5c.png'
const SECOND_AVATAR_FILE = '1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e5f.webp'
const FREE_STORAGE_BYTES = 1073741824
const TEST_EMAIL_SECRET = 'test-email-hash-secret-at-least-32-characters'
const TEST_EMAIL = 'ana@correo.com'
const CREATED_AT = '2025-03-04T18:20:00.000Z'

class FakeMeRepository implements MeRepository {
  readonly created: NewProfile[] = []
  readonly emailHashUpdates: { userId: string; emailHash: string }[] = []
  forceRaceUsernameTaken = false
  private readonly profiles = new Map<string, StoredProfile>()
  private readonly privacyByUser = new Map<string, StoredPrivacy>()

  seed(profile: StoredProfile): void {
    this.profiles.set(profile.id, profile)
    if (!this.privacyByUser.has(profile.id)) {
      this.privacyByUser.set(profile.id, {
        discoverableBy: 'name_or_username',
        acceptsLinkRequests: true,
        showNetwork: true,
        pendingIncomingRequests: 0,
      })
    }
  }

  seedPendingIncoming(userId: string, count: number): void {
    const current = this.privacyByUser.get(userId)
    if (current !== undefined) {
      this.privacyByUser.set(userId, { ...current, pendingIncomingRequests: count })
    }
  }

  findProfile(userId: string): Promise<StoredProfile | null> {
    return Promise.resolve(this.profiles.get(userId) ?? null)
  }

  isUsernameTaken(username: string): Promise<boolean> {
    return Promise.resolve([...this.profiles.values()].some((p) => p.username === username))
  }

  findExistingUsernames(usernames: readonly string[]): Promise<ReadonlySet<string>> {
    const existing = new Set<string>()
    const set = new Set(usernames)
    for (const profile of this.profiles.values()) {
      if (set.has(profile.username)) {
        existing.add(profile.username)
      }
    }
    return Promise.resolve(existing)
  }

  async createProfile(profile: NewProfile): Promise<CreateProfileResult> {
    if (this.profiles.has(profile.userId)) {
      return { status: 'already_onboarded' }
    }
    if (await this.isUsernameTaken(profile.username)) {
      return { status: 'username_taken' }
    }
    this.created.push(profile)
    const stored: StoredProfile = {
      id: profile.userId,
      username: profile.username,
      displayName: profile.displayName,
      avatarPath: profile.avatarPath,
      emailHash: profile.emailHash,
      createdAt: CREATED_AT,
      account: {
        id: `account-of-${profile.userId}`,
        name: profile.accountName,
        plan: { key: profile.planKey, name: 'Free' },
      },
    }
    this.profiles.set(profile.userId, stored)
    this.privacyByUser.set(profile.userId, {
      discoverableBy: 'name_or_username',
      acceptsLinkRequests: true,
      showNetwork: true,
      pendingIncomingRequests: 0,
    })
    return { status: 'created', profile: stored }
  }

  updateProfile(userId: string, changes: UpdateProfileChanges): Promise<UpdateProfileResult> {
    const existing = this.profiles.get(userId)
    if (existing === undefined) {
      return Promise.resolve({ status: 'not_found' })
    }
    if (this.forceRaceUsernameTaken) {
      return Promise.resolve({ status: 'username_taken' })
    }
    const updated: StoredProfile = {
      ...existing,
      ...(changes.displayName !== undefined ? { displayName: changes.displayName } : {}),
      ...(changes.username !== undefined ? { username: changes.username } : {}),
      ...(changes.avatarPath !== undefined ? { avatarPath: changes.avatarPath } : {}),
    }
    this.profiles.set(userId, updated)
    return Promise.resolve({
      status: 'updated',
      profile: updated,
      previousAvatarPath: existing.avatarPath,
    })
  }

  updateEmailHash(userId: string, emailHash: string): Promise<void> {
    this.emailHashUpdates.push({ userId, emailHash })
    const existing = this.profiles.get(userId)
    if (existing !== undefined) {
      this.profiles.set(userId, { ...existing, emailHash })
    }
    return Promise.resolve()
  }

  findPrivacy(userId: string): Promise<StoredPrivacy | null> {
    return Promise.resolve(this.privacyByUser.get(userId) ?? null)
  }

  updatePrivacy(userId: string, changes: UpdatePrivacyChanges): Promise<StoredPrivacy | null> {
    const existing = this.privacyByUser.get(userId)
    if (existing === undefined) {
      return Promise.resolve(null)
    }
    const updated: StoredPrivacy = {
      ...existing,
      ...(changes.discoverableBy !== undefined ? { discoverableBy: changes.discoverableBy } : {}),
      ...(changes.acceptsLinkRequests !== undefined
        ? { acceptsLinkRequests: changes.acceptsLinkRequests }
        : {}),
      ...(changes.showNetwork !== undefined ? { showNetwork: changes.showNetwork } : {}),
    }
    this.privacyByUser.set(userId, updated)
    return Promise.resolve(updated)
  }
}

class FakeFileStorage implements FileStorage {
  readonly uploads: string[] = []
  readonly deleted: string[] = []
  failDelete = false

  createSignedUploadUrl(path: string): Promise<SignedUpload> {
    this.uploads.push(path)
    return Promise.resolve({ path, uploadUrl: `https://storage.test/upload/${path}`, token: 't' })
  }

  createSignedReadUrl(path: string, expiresInSeconds: number): Promise<string | null> {
    return Promise.resolve(`https://storage.test/read/${path}?ttl=${String(expiresInSeconds)}`)
  }

  createSignedReadUrls(
    paths: readonly string[],
    expiresInSeconds: number,
  ): Promise<ReadonlyMap<string, string>> {
    return Promise.resolve(
      new Map(
        paths.map((path) => [
          path,
          `https://storage.test/read/${path}?ttl=${String(expiresInSeconds)}`,
        ]),
      ),
    )
  }

  stat(): Promise<null> {
    return Promise.resolve(null)
  }

  delete(path: string): Promise<void> {
    if (this.failDelete) {
      return Promise.reject(new Error('Storage delete failed'))
    }
    this.deleted.push(path)
    return Promise.resolve()
  }
}

class FakeEntitlementsProvider implements EntitlementsProvider {
  getEntitlements(): Promise<Entitlements> {
    return Promise.resolve({
      features: new Set(),
      limits: new Map<LimitKey, number>([['storage_bytes', FREE_STORAGE_BYTES]]),
    })
  }

  getUsage(): Promise<number> {
    return Promise.resolve(2048)
  }
}

async function expectAppError(promise: Promise<unknown>, code: ErrorCode): Promise<AppError> {
  const error: unknown = await promise.then(
    () => null,
    (reason: unknown) => reason,
  )
  expect(error).toBeInstanceOf(AppError)
  const appError = error as AppError
  expect(appError.code).toBe(code)
  return appError
}

describe('MeService', () => {
  let repository: FakeMeRepository
  let storage: FakeFileStorage
  let service: MeService

  beforeEach(() => {
    repository = new FakeMeRepository()
    storage = new FakeFileStorage()
    service = new MeService(
      repository,
      storage,
      new PlanEntitlements(new FakeEntitlementsProvider()),
      createEmailHasher(TEST_EMAIL_SECRET),
    )
  })

  it('creates the profile with a personal account named after the display name on the free plan', async () => {
    const me = await service.completeOnboarding(USER_ID, TEST_EMAIL, {
      username: 'ana.ruiz',
      displayName: 'Ana Ruiz',
      avatarPath: null,
    })

    expect(repository.created).toEqual([
      {
        userId: USER_ID,
        username: 'ana.ruiz',
        displayName: 'Ana Ruiz',
        avatarPath: null,
        emailHash: createEmailHasher(TEST_EMAIL_SECRET).hash(TEST_EMAIL),
        accountName: 'Ana Ruiz',
        planKey: DEFAULT_PLAN_KEY,
      },
    ])
    expect(me).toEqual({
      id: USER_ID,
      username: 'ana.ruiz',
      displayName: 'Ana Ruiz',
      avatarUrl: null,
      createdAt: CREATED_AT,
      account: {
        id: `account-of-${USER_ID}`,
        name: 'Ana Ruiz',
        plan: { key: 'free', name: 'Free' },
        storage: { usedBytes: 2048, limitBytes: FREE_STORAGE_BYTES },
      },
    })
  })

  it('accepts an avatar inside the caller folder and returns a signed read URL', async () => {
    const me = await service.completeOnboarding(USER_ID, TEST_EMAIL, {
      username: 'ana.ruiz',
      displayName: 'Ana Ruiz',
      avatarPath: `users/${USER_ID}/${AVATAR_FILE}`,
    })

    expect(me.avatarUrl).toBe(
      `https://storage.test/read/users/${USER_ID}/${AVATAR_FILE}?ttl=${String(AVATAR_READ_URL_TTL_SECONDS)}`,
    )
  })

  it.each([
    ['of another user', `users/${OTHER_USER_ID}/${AVATAR_FILE}`],
    ['without the users prefix', `${USER_ID}/${AVATAR_FILE}`],
    ['outside any user folder', AVATAR_FILE],
    ['with a nested folder', `users/${USER_ID}/nested/${AVATAR_FILE}`],
    ['with path traversal', `users/${USER_ID}/../${OTHER_USER_ID}/${AVATAR_FILE}`],
    ['with another extension', `users/${USER_ID}/9b2f6c1e-5a3d-4e7f-8b9c-0d1e2f3a4b5c.gif`],
  ])('rejects an avatar path %s', async (_case, avatarPath) => {
    const error = await expectAppError(
      service.completeOnboarding(USER_ID, TEST_EMAIL, {
        username: 'ana.ruiz',
        displayName: 'Ana Ruiz',
        avatarPath,
      }),
      'VALIDATION_ERROR',
    )

    expect(error.status).toBe(400)
    expect(repository.created).toEqual([])
  })

  it('rejects a username that is already taken on onboarding', async () => {
    await service.completeOnboarding(OTHER_USER_ID, 'otro@correo.com', {
      username: 'ana.ruiz',
      displayName: 'Otra Ana',
      avatarPath: null,
    })

    const error = await expectAppError(
      service.completeOnboarding(USER_ID, TEST_EMAIL, {
        username: 'ana.ruiz',
        displayName: 'Ana Ruiz',
        avatarPath: null,
      }),
      'USERNAME_TAKEN',
    )

    expect(error.status).toBe(409)
    expect(error.details).toEqual({
      fields: [{ field: 'body.username', message: 'This username is already taken.' }],
    })
  })

  it('rejects a second onboarding of the same user', async () => {
    await service.completeOnboarding(USER_ID, TEST_EMAIL, {
      username: 'ana.ruiz',
      displayName: 'Ana Ruiz',
      avatarPath: null,
    })

    await expectAppError(
      service.completeOnboarding(USER_ID, TEST_EMAIL, {
        username: 'ana.ruiz2',
        displayName: 'Ana Ruiz',
        avatarPath: null,
      }),
      'ALREADY_ONBOARDED',
    )
  })

  it('asks for onboarding when the user has no profile yet', async () => {
    const error = await expectAppError(service.getMe(USER_ID, TEST_EMAIL), 'ONBOARDING_REQUIRED')

    expect(error.status).toBe(404)
  })

  it('backfills email_hash on getMe when missing or changed', async () => {
    repository.seed({
      id: USER_ID,
      username: 'ana.ruiz',
      displayName: 'Ana Ruiz',
      avatarPath: null,
      emailHash: null,
      createdAt: CREATED_AT,
      account: {
        id: `account-of-${USER_ID}`,
        name: 'Ana Ruiz',
        plan: { key: 'free', name: 'Free' },
      },
    })

    const me = await service.getMe(USER_ID, '  ANA@CORREO.COM ')

    expect(me.createdAt).toBe(CREATED_AT)
    expect(repository.emailHashUpdates).toEqual([
      { userId: USER_ID, emailHash: createEmailHasher(TEST_EMAIL_SECRET).hash(TEST_EMAIL) },
    ])
  })

  it('returns availability and up to 3 free suggestions when username is taken', async () => {
    await service.completeOnboarding(USER_ID, TEST_EMAIL, {
      username: 'ana.ruiz',
      displayName: 'Ana Ruiz',
      avatarPath: null,
    })
    await service.completeOnboarding(OTHER_USER_ID, 'otro@correo.com', {
      username: 'ana.ruiz.m',
      displayName: 'Otra Ana',
      avatarPath: null,
    })

    expect(await service.getUsernameAvailability('ana.libre')).toEqual({
      available: true,
      suggestions: [],
    })

    const taken = await service.getUsernameAvailability('ana.ruiz')
    expect(taken.available).toBe(false)
    expect(taken.suggestions).toHaveLength(3)
    expect(taken.suggestions).not.toContain('ana.ruiz')
    expect(taken.suggestions).not.toContain('ana.ruiz.m')
    for (const suggestion of taken.suggestions) {
      expect(suggestion.length).toBeLessThanOrEqual(30)
    }
  })

  it('updates only displayName without touching username or avatar', async () => {
    await service.completeOnboarding(USER_ID, TEST_EMAIL, {
      username: 'ana.ruiz',
      displayName: 'Ana Ruiz',
      avatarPath: `users/${USER_ID}/${AVATAR_FILE}`,
    })

    const updated = await service.updateProfile(USER_ID, { displayName: 'Ana Ruiz Morales' })

    expect(updated.displayName).toBe('Ana Ruiz Morales')
    expect(updated.username).toBe('ana.ruiz')
    expect(updated.avatarUrl).toContain(AVATAR_FILE)
    expect(storage.deleted).toEqual([])
  })

  it('allows sending the same username without conflict against self', async () => {
    await service.completeOnboarding(USER_ID, TEST_EMAIL, {
      username: 'ana.ruiz',
      displayName: 'Ana Ruiz',
      avatarPath: null,
    })

    const updated = await service.updateProfile(USER_ID, {
      username: 'ana.ruiz',
      displayName: 'Ana R.',
    })

    expect(updated.username).toBe('ana.ruiz')
    expect(updated.displayName).toBe('Ana R.')
  })

  it('rejects a taken username on update via pre-check and race condition', async () => {
    await service.completeOnboarding(USER_ID, TEST_EMAIL, {
      username: 'ana.ruiz',
      displayName: 'Ana Ruiz',
      avatarPath: null,
    })
    await service.completeOnboarding(OTHER_USER_ID, 'otro@correo.com', {
      username: 'sofia.perez',
      displayName: 'Sofía',
      avatarPath: null,
    })

    await expectAppError(
      service.updateProfile(USER_ID, { username: 'sofia.perez' }),
      'USERNAME_TAKEN',
    )

    repository.forceRaceUsernameTaken = true
    await expectAppError(
      service.updateProfile(USER_ID, { username: 'ana.nueva' }),
      'USERNAME_TAKEN',
    )
  })

  it('rejects an empty update payload and foreign avatar prefix', async () => {
    await service.completeOnboarding(USER_ID, TEST_EMAIL, {
      username: 'ana.ruiz',
      displayName: 'Ana Ruiz',
      avatarPath: null,
    })

    await expectAppError(service.updateProfile(USER_ID, {}), 'VALIDATION_ERROR')
    await expectAppError(
      service.updateProfile(USER_ID, { avatarPath: `users/${OTHER_USER_ID}/${AVATAR_FILE}` }),
      'VALIDATION_ERROR',
    )
  })

  it('deletes the previous avatar when replacing or removing it, and tolerates delete failures', async () => {
    const firstPath = `users/${USER_ID}/${AVATAR_FILE}`
    const secondPath = `users/${USER_ID}/${SECOND_AVATAR_FILE}`
    await service.completeOnboarding(USER_ID, TEST_EMAIL, {
      username: 'ana.ruiz',
      displayName: 'Ana Ruiz',
      avatarPath: firstPath,
    })

    const replaced = await service.updateProfile(USER_ID, { avatarPath: secondPath })
    expect(replaced.avatarUrl).toContain(SECOND_AVATAR_FILE)
    expect(storage.deleted).toEqual([firstPath])

    const samePath = await service.updateProfile(USER_ID, { avatarPath: secondPath })
    expect(samePath.avatarUrl).toContain(SECOND_AVATAR_FILE)
    expect(storage.deleted).toEqual([firstPath])

    storage.failDelete = true
    const removed = await service.updateProfile(USER_ID, { avatarPath: null })
    expect(removed.avatarUrl).toBeNull()
  })

  it('creates the avatar upload inside the caller folder', async () => {
    const upload = await service.createAvatarUpload(USER_ID, {
      contentType: 'image/webp',
      sizeBytes: AVATAR_MAX_BYTES,
    })

    expect(upload.path).toMatch(new RegExp(`^users/${USER_ID}/[0-9a-f-]{36}\\.webp$`))
    expect(storage.uploads).toEqual([upload.path])
  })

  it('rejects an avatar larger than 5 MB', async () => {
    await expectAppError(
      service.createAvatarUpload(USER_ID, {
        contentType: 'image/png',
        sizeBytes: AVATAR_MAX_BYTES + 1,
      }),
      'VALIDATION_ERROR',
    )
    expect(storage.uploads).toEqual([])
  })

  it('returns default privacy settings with pending incoming requests count', async () => {
    await service.completeOnboarding(USER_ID, TEST_EMAIL, {
      username: 'ana.ruiz',
      displayName: 'Ana Ruiz',
      avatarPath: null,
    })
    repository.seedPendingIncoming(USER_ID, 2)

    const privacy = await service.getPrivacy(USER_ID)
    expect(privacy).toEqual({
      findableBy: 'name_or_username',
      linkRequests: 'anyone',
      showNetwork: true,
      pendingIncomingRequests: 2,
    })
  })

  it('updates individual privacy fields without altering untouched settings', async () => {
    await service.completeOnboarding(USER_ID, TEST_EMAIL, {
      username: 'ana.ruiz',
      displayName: 'Ana Ruiz',
      avatarPath: null,
    })

    const first = await service.updatePrivacy(USER_ID, { findableBy: 'username_only' })
    expect(first).toEqual({
      findableBy: 'username_only',
      linkRequests: 'anyone',
      showNetwork: true,
      pendingIncomingRequests: 0,
    })

    const second = await service.updatePrivacy(USER_ID, {
      linkRequests: 'nobody',
      showNetwork: false,
    })
    expect(second).toEqual({
      findableBy: 'username_only',
      linkRequests: 'nobody',
      showNetwork: false,
      pendingIncomingRequests: 0,
    })
  })

  it('throws ONBOARDING_REQUIRED on privacy endpoints before onboarding and rejects empty updates', async () => {
    await expectAppError(service.getPrivacy(USER_ID), 'ONBOARDING_REQUIRED')
    await expectAppError(
      service.updatePrivacy(USER_ID, { showNetwork: false }),
      'ONBOARDING_REQUIRED',
    )

    await service.completeOnboarding(USER_ID, TEST_EMAIL, {
      username: 'ana.ruiz',
      displayName: 'Ana Ruiz',
      avatarPath: null,
    })
    await expectAppError(service.updatePrivacy(USER_ID, {}), 'VALIDATION_ERROR')
  })
})
