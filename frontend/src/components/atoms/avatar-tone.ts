export type AvatarTone = 'lilac' | 'peach' | 'sky' | 'sand' | 'mint' | 'rose'

const AVATAR_TONES: readonly AvatarTone[] = ['lilac', 'peach', 'sky', 'sand', 'mint', 'rose']

export function avatarToneFor(seed: string): AvatarTone {
  let hash = 0
  for (let index = 0; index < seed.length; index += 1) {
    hash = (hash * 31 + seed.charCodeAt(index)) >>> 0
  }
  return AVATAR_TONES[hash % AVATAR_TONES.length] ?? 'lilac'
}
