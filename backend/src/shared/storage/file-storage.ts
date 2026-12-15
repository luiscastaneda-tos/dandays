export interface SignedUpload {
  readonly path: string
  readonly uploadUrl: string
  readonly token: string
}

export interface StoredObjectStat {
  readonly sizeBytes: number
  readonly contentType: string | null
}

export interface FileStorage {
  createSignedUploadUrl(path: string): Promise<SignedUpload>
  createSignedReadUrl(path: string, expiresInSeconds: number): Promise<string | null>
  createSignedReadUrls(
    paths: readonly string[],
    expiresInSeconds: number,
  ): Promise<ReadonlyMap<string, string>>
  stat(path: string): Promise<StoredObjectStat | null>
  delete(path: string): Promise<void>
}
