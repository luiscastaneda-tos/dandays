import type { Metadata } from 'next'
import { SplitMain, SplitPanel } from '@/components/organisms/SplitScreen'
import { SignupForm } from '@/features/auth/components/SignupForm'
import { SignupShowcase } from '@/features/auth/components/SignupShowcase'
import { authCopy } from '@/features/auth/copy'

export const metadata: Metadata = {
  title: authCopy.signup.metaTitle,
}

export default function SignupPage() {
  return (
    <>
      <SplitPanel label={authCopy.signup.panelLabel}>
        <SignupShowcase />
      </SplitPanel>
      <SplitMain>
        <SignupForm />
      </SplitMain>
    </>
  )
}
