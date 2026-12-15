'use client'

import { useState } from 'react'
import Image from 'next/image'

export type AvatarSize = 'xs' | 'sm' | 'md' | 'lg'

export type AvatarTone = 'lilac' | 'peach' | 'sky' | 'sand' | 'mint' | 'rose'

const sizeStyles: Record<AvatarSize, string> = {
  xs: 'size-8 text-xs',
  sm: 'size-10 text-base',
  md: 'size-16 text-2xl md:size-20 md:text-3xl',
  lg: 'size-24 text-[34px] md:size-26 md:text-[40px]',
}

const toneStyles: Record<AvatarTone, string> = {
  lilac: 'bg-primary-soft text-primary',
  peach: 'bg-avatar-peach text-avatar-peach-ink',
  sky: 'bg-avatar-sky text-avatar-sky-ink',
  sand: 'bg-avatar-sand text-avatar-sand-ink',
  mint: 'bg-avatar-mint text-avatar-mint-ink',
  rose: 'bg-avatar-rose text-avatar-rose-ink',
}

export const AVATAR_TONES: readonly AvatarTone[] = ['lilac', 'peach', 'sky', 'sand', 'mint', 'rose']

export function avatarToneFor(seed: string): AvatarTone {
  let hash = 0
  for (let index = 0; index < seed.length; index += 1) {
    hash = (hash * 31 + seed.charCodeAt(index)) >>> 0
  }
  return AVATAR_TONES[hash % AVATAR_TONES.length] ?? 'lilac'
}

type AvatarProps = {
  src: string | null
  alt: string
  initials: string
  size?: AvatarSize
  tone?: AvatarTone
  className?: string
}

export function Avatar({
  src,
  alt,
  initials,
  size = 'md',
  tone = 'lilac',
  className = '',
}: AvatarProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const showImage = src !== null && src !== failedSrc

  return (
    <div
      className={`relative flex flex-none items-center justify-center overflow-hidden rounded-full font-serif font-medium ${toneStyles[tone]} ${sizeStyles[size]} ${className}`.trim()}
    >
      {showImage ? (
        <Image
          src={src}
          alt={alt}
          fill
          unoptimized
          className="object-cover"
          onError={() => setFailedSrc(src)}
        />
      ) : (
        <span aria-hidden="true">{initials}</span>
      )}
    </div>
  )
}
