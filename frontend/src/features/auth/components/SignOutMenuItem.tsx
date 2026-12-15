'use client'

import { useFormStatus } from 'react-dom'
import { LogOutIcon } from '@/components/atoms/icons'
import { Spinner } from '@/components/atoms/Spinner'
import { UnstyledButton } from '@/components/atoms/UnstyledButton'
import { signOutAction } from '@/features/auth/actions'
import { authCopy } from '@/features/auth/copy'

function SignOutMenuSubmit() {
  const { pending } = useFormStatus()

  return (
    <UnstyledButton
      type="submit"
      disabled={pending}
      className="flex w-full items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium text-danger transition-colors hover:bg-danger-soft focus-visible:outline-danger disabled:opacity-70"
    >
      <span className="flex items-center gap-2.5">
        <LogOutIcon size={17} />
        <span>{authCopy.home.signOut}</span>
      </span>
      {pending ? <Spinner size={15} /> : null}
    </UnstyledButton>
  )
}

export function SignOutMenuItem() {
  return (
    <form action={signOutAction}>
      <SignOutMenuSubmit />
    </form>
  )
}
