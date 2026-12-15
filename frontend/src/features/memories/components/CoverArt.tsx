'use client'

import Image from 'next/image'
import { useState } from 'react'

type CoverPalette = {
  bg: string
  backHill: string
  frontHill: string
  sun: string
}

const COVER_PALETTES: readonly CoverPalette[] = [
  {
    bg: 'bg-[#e6d5c8]',
    backHill: '#c6a58e',
    frontHill: '#a8836b',
    sun: '#f4ece5',
  },
  {
    bg: 'bg-[#cde2d2]',
    backHill: '#9cc2a8',
    frontHill: '#74a285',
    sun: '#eef7f0',
  },
  {
    bg: 'bg-[#cddce8]',
    backHill: '#9ab6cc',
    frontHill: '#7695b0',
    sun: '#eef4f9',
  },
  {
    bg: 'bg-[#dfd0e8]',
    backHill: '#b99cc9',
    frontHill: '#9877ab',
    sun: '#f4eef8',
  },
  {
    bg: 'bg-[#e1dcc2]',
    backHill: '#bfb68c',
    frontHill: '#9c9268',
    sun: '#f6f4e8',
  },
]

const FALLBACK_PALETTE: CoverPalette = {
  bg: 'bg-[#e6d5c8]',
  backHill: '#c6a58e',
  frontHill: '#a8836b',
  sun: '#f4ece5',
}

function paletteFor(seed: string): CoverPalette {
  let hash = 0
  for (let index = 0; index < seed.length; index += 1) {
    hash = (hash * 31 + seed.charCodeAt(index)) >>> 0
  }
  return COVER_PALETTES[hash % COVER_PALETTES.length] ?? FALLBACK_PALETTE
}

type CoverArtProps = {
  src: string | null
  alt: string
  seed: string
  className?: string
}

export function CoverArt({ src, alt, seed, className = '' }: CoverArtProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const palette = paletteFor(seed)
  const showImage = src !== null && src !== failedSrc

  return (
    <div className={`relative overflow-hidden ${palette.bg} ${className}`.trim()}>
      {showImage ? (
        <Image
          src={src}
          alt={alt}
          fill
          unoptimized
          onError={() => setFailedSrc(src)}
          className="object-cover"
        />
      ) : (
        <svg
          viewBox="0 0 320 180"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
          className="h-full w-full"
        >
          <circle cx="242" cy="52" r="22" fill={palette.sun} opacity="0.85" />
          <path
            d="M0 142 L84 74 L172 132 L248 86 L320 130 L320 180 L0 180 Z"
            fill={palette.backHill}
          />
          <path d="M0 156 L112 96 L214 148 L320 112 L320 180 L0 180 Z" fill={palette.frontHill} />
        </svg>
      )}
    </div>
  )
}
