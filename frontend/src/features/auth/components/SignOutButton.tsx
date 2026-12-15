'use client'

import { useFormStatus } from 'react-dom'
import { SubmitButton } from '@/components/molecules/SubmitButton'
import { signOutAction } from '@/features/auth/actions'
import { authCopy } from '@/features/auth/copy'

function SignOutSubmit() {
  const { pending } = useFormStatus()

  return (
    <SubmitButton variant="secondary" pending={pending}>
      {authCopy.home.signOut}
    </SubmitButton>
  )
}

export function SignOutButton() {
  return (
    <form action={signOutAction}>
      <SignOutSubmit />
    </form>
  )
}
