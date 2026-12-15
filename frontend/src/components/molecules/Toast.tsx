import type { ReactNode } from 'react'
import { AlertIcon, CheckIcon, CloseIcon, MailIcon } from '@/components/atoms/icons'

export type ToastVariant = 'success' | 'error' | 'info'

const toastVisuals: Record<ToastVariant, { icon: ReactNode; iconStyles: string }> = {
  success: { icon: <CheckIcon size={16} />, iconStyles: 'bg-success-soft text-success' },
  error: { icon: <AlertIcon size={16} />, iconStyles: 'bg-danger-soft text-danger' },
  info: { icon: <MailIcon size={16} />, iconStyles: 'bg-primary-soft text-primary' },
}

type ToastProps = {
  variant: ToastVariant
  message: string
  dismissLabel: string
  onDismiss: () => void
}

export function Toast({ variant, message, dismissLabel, onDismiss }: ToastProps) {
  const { icon, iconStyles } = toastVisuals[variant]

  return (
    <li className="pointer-events-auto flex w-full items-start gap-3 rounded-memo border border-line-soft bg-surface p-3.5 text-[15px] text-ink shadow-toast">
      <span
        aria-hidden="true"
        className={`flex size-8 flex-none items-center justify-center rounded-full ${iconStyles}`}
      >
        {icon}
      </span>
      <p className="m-0 flex-1 self-center">{message}</p>
      <button
        type="button"
        onClick={onDismiss}
        aria-label={dismissLabel}
        className="flex size-8 flex-none cursor-pointer items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-hover hover:text-ink active:bg-line-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <CloseIcon size={16} />
      </button>
    </li>
  )
}
