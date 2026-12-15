export const PLACEHOLDER_ENV = {
  NODE_ENV: 'test',
  DATABASE_URL: 'postgresql://placeholder:placeholder@localhost:5432/placeholder',
  DIRECT_URL: 'postgresql://placeholder:placeholder@localhost:5432/placeholder',
  SUPABASE_URL: 'https://placeholder.supabase.co',
  SUPABASE_SECRET_KEY: 'placeholder-secret-key',
  CORS_ORIGINS: 'http://localhost:3000',
  EMAIL_HASH_SECRET: 'placeholder-email-hash-secret-at-least-32-chars',
  RESEND_API_KEY: 're_placeholder_key',
}

Object.assign(process.env, PLACEHOLDER_ENV)
