export type BrandAssetVariant = 'full' | 'wordmark' | 'symbol' | 'micro'

export type BrandAsset = {
  readonly src: string
  readonly width: number
  readonly height: number
}

export const brandAssets: Record<BrandAssetVariant, BrandAsset> = {
  full: { src: '/assets/dd-full-logo.png', width: 1920, height: 655 },
  wordmark: { src: '/assets/dd-wordmark.png', width: 1925, height: 424 },
  symbol: { src: '/assets/dd-symbol.png', width: 703, height: 832 },
  micro: { src: '/assets/dd-micro.png', width: 355, height: 355 },
}
