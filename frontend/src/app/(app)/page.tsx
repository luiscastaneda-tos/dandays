import type { Metadata } from 'next'
import { SignOutButton } from '@/features/auth/components/SignOutButton'
import { ProfileHome } from '@/features/profile/components/ProfileHome'
import { profileCopy } from '@/features/profile/copy'

export const metadata: Metadata = {
  title: profileCopy.home.metaTitle,
}

export default function HomePage() {
  return <ProfileHome actions={<SignOutButton />} />
}
