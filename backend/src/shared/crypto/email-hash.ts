import { createHmac } from 'node:crypto'

export interface EmailHasher {
  hash(email: string): string
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

export function hashEmail(email: string, secret: string): string {
  return createHmac('sha256', secret).update(normalizeEmail(email)).digest('hex')
}

export function createEmailHasher(secret: string): EmailHasher {
  return {
    hash: (email: string) => hashEmail(email, secret),
  }
}
