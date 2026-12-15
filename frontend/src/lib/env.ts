import { z } from 'zod'

const API_VERSION_PREFIX = '/api/v1'

const envSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  NEXT_PUBLIC_SITE_URL: z.url(),
})

const serverEnvSchema = z.object({
  API_URL: z
    .url()
    .transform((value) => value.replace(/\/+$/, ''))
    .refine((value) => value.endsWith(API_VERSION_PREFIX), {
      error: `API_URL must end with ${API_VERSION_PREFIX}`,
    }),
})

export const env = envSchema.parse({
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
})

let serverEnv: z.infer<typeof serverEnvSchema> | undefined

export function getServerEnv(): z.infer<typeof serverEnvSchema> {
  serverEnv ??= serverEnvSchema.parse({ API_URL: process.env.API_URL })
  return serverEnv
}

export function apiOrigin(): string {
  return getServerEnv().API_URL.slice(0, -API_VERSION_PREFIX.length)
}

export function siteUrl(pathWithQuery: string): string {
  return new URL(pathWithQuery, env.NEXT_PUBLIC_SITE_URL).toString()
}
