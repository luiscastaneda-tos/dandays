import { z } from 'zod'

function splitList(value: string): string[] {
  return value
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0)
}

function removeTrailingSlashes(value: string): string {
  return value.replace(/\/+$/, '')
}

const DEFAULT_EMAIL_FROM = 'Dandays <onboarding@resend.dev>'

function emptyToUndefined(value: string | undefined): string | undefined {
  return value === undefined || value === '' ? undefined : value
}

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.url(),
  DIRECT_URL: z.url(),
  SUPABASE_URL: z.url().transform(removeTrailingSlashes),
  SUPABASE_SECRET_KEY: z.string().trim().min(1),
  CORS_ORIGINS: z.string().min(1).transform(splitList),
  APP_URL: z.url().transform(removeTrailingSlashes).optional(),
  EMAIL_HASH_SECRET: z.string().trim().min(32),
  RESEND_API_KEY: z.string().trim().min(1),
  EMAIL_FROM: z
    .string()
    .trim()
    .optional()
    .transform((value) => (value === undefined || value === '' ? DEFAULT_EMAIL_FROM : value)),
  STRIPE_SECRET_KEY: z.string().trim().optional().transform(emptyToUndefined),
  STRIPE_WEBHOOK_SECRET: z.string().trim().optional().transform(emptyToUndefined),
  PUBLIC_MEDIA_READ_URL_TTL_SECONDS: z.coerce.number().int().positive().default(600),
})

export type Env = z.output<typeof envSchema>

export function parseEnv(source: NodeJS.ProcessEnv): Env {
  const result = envSchema.safeParse(source)
  if (!result.success) {
    throw new Error(
      `Invalid environment variables. Define them in backend/.env for local development (see backend/.env.example) or in the Vercel project settings:\n${z.prettifyError(result.error)}`,
    )
  }
  return result.data
}

export const env = parseEnv(process.env)
