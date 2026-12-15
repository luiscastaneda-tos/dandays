import Image from 'next/image'

export type BrandLogoTone = 'brand' | 'inverse'

export type BrandLogoSize = 'sm' | 'md' | 'lg'

const toneStyles: Record<BrandLogoTone, string> = {
  brand: '',
  inverse: 'brightness-0 invert',
}

const sizeStyles: Record<BrandLogoSize, string> = {
  sm: 'h-6 w-auto',
  md: 'h-9 w-auto',
  lg: 'h-11 w-auto',
}

type BrandLogoProps = {
  src: string
  width: number
  height: number
  alt: string
  tone?: BrandLogoTone
  size?: BrandLogoSize
  className?: string
}

export function BrandLogo({
  src,
  width,
  height,
  alt,
  tone = 'brand',
  size = 'md',
  className = '',
}: BrandLogoProps) {
  return (
    <Image
      src={src}
      width={width}
      height={height}
      alt={alt}
      loading="eager"
      className={`object-contain ${sizeStyles[size]} ${toneStyles[tone]} ${className}`.trim()}
    />
  )
}
