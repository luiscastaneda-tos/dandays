import { AlertIcon, CheckIcon } from '@/components/atoms/icons'
import { Spinner } from '@/components/atoms/Spinner'
import { profileCopy } from '@/features/profile/copy'
import type { UsernameAvailabilityStatus } from '@/features/profile/hooks/useUsernameAvailability'

const { availability: copy, fields } = profileCopy

function StatusContent({
  availability,
  invalidMessage,
}: {
  availability: UsernameAvailabilityStatus
  invalidMessage?: string | null
}) {
  switch (availability) {
    case 'current':
      return (
        <span className="flex items-center gap-1.5 text-muted">
          <CheckIcon size={16} />
          {copy.current}
        </span>
      )
    case 'available':
      return (
        <span className="flex items-center gap-1.5 text-success">
          <CheckIcon size={16} />
          {copy.available}
        </span>
      )
    case 'taken':
      return (
        <span className="flex items-center gap-1.5 text-danger">
          <AlertIcon size={16} />
          {copy.taken}
        </span>
      )
    case 'checking':
      return (
        <span className="flex items-center gap-1.5 text-muted">
          <Spinner size={14} />
          {copy.checking}
        </span>
      )
    case 'invalid':
      return <span className="text-danger">{invalidMessage ?? fields.usernameRules}</span>
    case 'empty':
    case 'unknown':
      return <span className="text-muted">{fields.usernameRules}</span>
  }
}

export function UsernameStatus({
  id,
  availability,
  invalidMessage,
}: {
  id: string
  availability: UsernameAvailabilityStatus
  invalidMessage?: string | null
}) {
  return (
    <p id={id} aria-live="polite" className="m-0 min-h-5 text-[13px] font-medium">
      <StatusContent availability={availability} invalidMessage={invalidMessage} />
    </p>
  )
}
