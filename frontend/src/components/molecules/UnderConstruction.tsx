import { ArrowLeftIcon, ClockIcon } from '@/components/atoms/icons'
import { ActionLink } from '@/components/atoms/Link'
import {
  StatusActions,
  StatusIcon,
  StatusPanel,
  StatusText,
} from '@/components/molecules/StatusPanel'
import { StatusTitle } from '@/components/molecules/StatusTitle'

type UnderConstructionProps = {
  title: string
  description: string
  backHref: string
  backLabel: string
}

export function UnderConstruction({
  title,
  description,
  backHref,
  backLabel,
}: UnderConstructionProps) {
  const titleId = 'under-construction-title'

  return (
    <div className="mx-auto flex w-full max-w-lg flex-1 items-center py-10">
      <div className="w-full rounded-card border border-line-soft bg-surface p-7 shadow-sm sm:p-9">
        <StatusPanel labelledBy={titleId}>
          <StatusIcon tone="brand">
            <ClockIcon size={24} />
          </StatusIcon>
          <StatusTitle id={titleId}>{title}</StatusTitle>
          <StatusText>{description}</StatusText>
          <StatusActions>
            <ActionLink href={backHref}>
              <ArrowLeftIcon size={16} />
              {backLabel}
            </ActionLink>
          </StatusActions>
        </StatusPanel>
      </div>
    </div>
  )
}
