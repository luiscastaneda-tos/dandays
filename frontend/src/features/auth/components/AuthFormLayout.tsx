import type { ReactNode } from 'react'
import { TextDivider } from '@/components/molecules/TextDivider'
import { OAuthButtons } from '@/features/auth/components/OAuthButtons'
import { authCopy } from '@/features/auth/copy'

type AuthFormLayoutProps = {
  title: string
  notice?: ReactNode
  footer: ReactNode
  children: ReactNode
}

export function AuthFormLayout({ title, notice, footer, children }: AuthFormLayoutProps) {
  return (
    <div className="flex flex-1 flex-col gap-4 lg:gap-5">
      <h1 className="m-0 font-serif text-[34px] leading-[1.05] font-medium tracking-[-0.02em] lg:text-[44px]">
        {title}
      </h1>
      {notice}
      <OAuthButtons />
      <TextDivider>{authCopy.providers.divider}</TextDivider>
      {children}
      <p className="m-0 mt-auto pt-2 text-center text-[15px] text-ink-soft lg:mt-0 lg:border-t lg:border-divider-soft lg:pt-4">
        {footer}
      </p>
    </div>
  )
}
