import { UserIcon } from '@/components/atoms/icons'
import { ActionLink, ButtonLink } from '@/components/atoms/Link'
import {
  StatusActions,
  StatusIcon,
  StatusPanel,
  StatusText,
} from '@/components/molecules/StatusPanel'
import { StatusTitle } from '@/components/molecules/StatusTitle'
import { routes } from '@/lib/routes'
import { authCopy } from '@/features/auth/copy'

const { emailTaken } = authCopy

export function EmailTakenStatus({ email }: { email: string }) {
  return (
    <StatusPanel labelledBy="email-taken-title">
      <StatusIcon tone="brand">
        <UserIcon size={26} />
      </StatusIcon>
      <StatusTitle id="email-taken-title">{emailTaken.title}</StatusTitle>
      <StatusText>
        <strong>{email}</strong>
        {emailTaken.textEnd}
      </StatusText>
      <StatusActions>
        <ButtonLink href={routes.login}>{emailTaken.login}</ButtonLink>
        <ActionLink href={routes.resetRequest} className="self-center">
          {emailTaken.reset}
        </ActionLink>
      </StatusActions>
    </StatusPanel>
  )
}
