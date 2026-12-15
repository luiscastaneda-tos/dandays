import type { Metadata } from 'next'
import { SplitMain, SplitPanel } from '@/components/organisms/SplitScreen'
import { LoginShowcase } from '@/features/auth/components/LoginShowcase'
import { LoginView } from '@/features/auth/components/LoginView'
import { authCopy } from '@/features/auth/copy'

export const metadata: Metadata = {
  title: authCopy.login.metaTitle,
}

export default function LoginPage({ searchParams }: PageProps<'/entrar'>) {
  return (
    <>
      <SplitPanel label={authCopy.login.panelLabel}>
        <LoginShowcase />
      </SplitPanel>
      <SplitMain>
        <LoginView searchParams={searchParams} />
      </SplitMain>
    </>
  )
}
