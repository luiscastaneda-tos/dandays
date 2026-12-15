export const FEATURE_KEYS = [] as const

export const LIMIT_KEYS = ['storage_bytes', 'accounts'] as const

export type FeatureKey = (typeof FEATURE_KEYS)[number]

export type LimitKey = (typeof LIMIT_KEYS)[number]
