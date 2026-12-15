import { ClockIcon } from '@/components/atoms/icons'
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

const { linkExpired } = authCopy

export function LinkExpiredStatus() {
  return (
    <StatusPanel labelledBy="link-expired-title">
      <StatusIcon tone="warning">
        <ClockIcon size={26} />
      </StatusIcon>
      <StatusTitle id="link-expired-title">{linkExpired.title}</StatusTitle>
      <StatusText>{linkExpired.text}</StatusText>
      <StatusActions>
        <ButtonLink href={routes.resetRequest}>{linkExpired.cta}</ButtonLink>
        <ActionLink href={routes.login} className="self-center">
          {linkExpired.login}
        </ActionLink>
      </StatusActions>
    </StatusPanel>
  )
}
