import type { Metadata } from 'next'
import { NewPasswordForm } from '@/features/auth/components/NewPasswordForm'
import { authCopy } from '@/features/auth/copy'

export const metadata: Metadata = {
  title: authCopy.newPassword.metaTitle,
}

export default function NewPasswordPage() {
  return <NewPasswordForm />
}
