import type { Metadata } from 'next'
import { ResetRequestForm } from '@/features/auth/components/ResetRequestForm'
import { authCopy } from '@/features/auth/copy'

export const metadata: Metadata = {
  title: authCopy.resetRequest.metaTitle,
}

export default function ResetRequestPage() {
  return <ResetRequestForm />
}
