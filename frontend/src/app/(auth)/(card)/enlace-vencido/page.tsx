import type { Metadata } from 'next'
import { LinkExpiredStatus } from '@/features/auth/components/LinkExpiredStatus'
import { authCopy } from '@/features/auth/copy'

export const metadata: Metadata = {
  title: authCopy.linkExpired.metaTitle,
}

export default function LinkExpiredPage() {
  return <LinkExpiredStatus />
}
