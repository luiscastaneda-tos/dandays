import { Suspense } from 'react'
import { LinkIcon } from '@/components/atoms/icons'
import { TextLink } from '@/components/atoms/Link'
import { InlineAlert } from '@/components/molecules/InlineAlert'
import { extractSafeNextPath, routes } from '@/lib/routes'
import { AuthFormLayout } from '@/features/auth/components/AuthFormLayout'
import { LoginForm } from '@/features/auth/components/LoginForm'
import { authCopy } from '@/features/auth/copy'

const { login } = authCopy

type LoginSearchParams = Promise<Record<string, string | string[] | undefined>>

function readSingleParam(value: string | string[] | undefined): string | null {
  return typeof value === 'string' ? value : null
}

async function LoginContent({ searchParams }: { searchParams: LoginSearchParams }) {
  const params = await searchParams
  const error = readSingleParam(params.error)
  const nextPath = extractSafeNextPath(readSingleParam(params.next))

  const notice =
    error === 'oauth' ? (
      <InlineAlert>{login.oauthFailed}</InlineAlert>
    ) : nextPath !== null ? (
      <InlineAlert tone="brand" icon={<LinkIcon size={18} className="mt-px flex-none" />}>
        {login.redirectNotice}
      </InlineAlert>
    ) : null

  return (
    <AuthFormLayout
      title={login.title}
      notice={notice}
      footer={
        <>
          {login.noAccount}{' '}
          <TextLink href={routes.signup} className="font-semibold">
            {login.signupLink}
          </TextLink>
        </>
      }
    >
      <LoginForm nextPath={nextPath} />
    </AuthFormLayout>
  )
}

export function LoginView({ searchParams }: { searchParams: LoginSearchParams }) {
  return (
    <Suspense
      fallback={
        <AuthFormLayout
          title={login.title}
          footer={
            <>
              {login.noAccount}{' '}
              <TextLink href={routes.signup} className="font-semibold">
                {login.signupLink}
              </TextLink>
            </>
          }
        >
          <LoginForm nextPath={null} />
        </AuthFormLayout>
      }
    >
      <LoginContent searchParams={searchParams} />
    </Suspense>
  )
}
