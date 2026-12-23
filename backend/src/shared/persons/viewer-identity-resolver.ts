export interface ViewerPersonOverride {
  readonly nickname: string | null
  readonly fullName: string | null
  readonly avatarPath: string | null
}

export interface ViewerIdentityResolver {
  findOverridesByAccount(
    viewerAccountId: string,
    userIds: readonly string[],
  ): Promise<ReadonlyMap<string, ViewerPersonOverride>>
  findOverridesByUser(
    viewerUserId: string,
    userIds: readonly string[],
  ): Promise<ReadonlyMap<string, ViewerPersonOverride>>
}

export interface IdentitySubject {
  readonly displayName: string
  readonly avatarPath: string | null
}

export function applyViewerOverride(
  user: IdentitySubject,
  override: ViewerPersonOverride | undefined,
): IdentitySubject {
  if (override === undefined) {
    return { displayName: user.displayName, avatarPath: user.avatarPath }
  }
  return {
    displayName: override.nickname ?? override.fullName ?? user.displayName,
    avatarPath: override.avatarPath ?? user.avatarPath,
  }
}

export function applyViewerAvatarOnly(
  user: IdentitySubject,
  override: ViewerPersonOverride | undefined,
): IdentitySubject {
  if (override === undefined) {
    return { displayName: user.displayName, avatarPath: user.avatarPath }
  }
  return {
    displayName: user.displayName,
    avatarPath: override.avatarPath ?? user.avatarPath,
  }
}

export const EMPTY_VIEWER_OVERRIDES: ReadonlyMap<string, ViewerPersonOverride> = new Map()

export const EMPTY_VIEWER_IDENTITY_RESOLVER: ViewerIdentityResolver = {
  findOverridesByAccount: () => Promise.resolve(EMPTY_VIEWER_OVERRIDES),
  findOverridesByUser: () => Promise.resolve(EMPTY_VIEWER_OVERRIDES),
}
