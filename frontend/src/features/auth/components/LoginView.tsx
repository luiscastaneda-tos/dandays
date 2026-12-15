import { Suspense } from 'react'
import { TextLink } from '@/components/atoms/Link'
import { InlineAlert } from '@/components/molecules/InlineAlert'
import { routes } from '@/lib/routes'
import { AuthFormLayout } from '@/features/auth/components/AuthFormLayout'
import { LoginForm } from '@/features/auth/components/LoginForm'
import { authCopy } from '@/features/auth/copy'

const { login } = authCopy

type LoginSearchParams = Promise<Record<string, string | string[] | undefined>>

async function LoginNotice({ searchParams }: { searchParams: LoginSearchParams }) {
  const { error } = await searchParams
  return error === 'oauth' ? <InlineAlert>{login.oauthFailed}</InlineAlert> : null
}

export function LoginView({ searchParams }: { searchParams: LoginSearchParams }) {
  return (
    <AuthFormLayout
      title={login.title}
      notice={
        <Suspense fallback={null}>
          <LoginNotice searchParams={searchParams} />
        </Suspense>
      }
      footer={
        <>
          {login.noAccount}{' '}
          <TextLink href={routes.signup} className="font-semibold">
            {login.signupLink}
          </TextLink>
        </>
      }
    >
      <LoginForm />
    </AuthFormLayout>
  )
}
