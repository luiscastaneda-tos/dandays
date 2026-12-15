import { Toast, type ToastVariant } from '@/components/molecules/Toast'

export type ToastItem = {
  id: string
  variant: ToastVariant
  message: string
}

type ToastViewportProps = {
  toasts: ToastItem[]
  onDismiss: (id: string) => void
  dismissLabel: string
  regionLabel: string
}

function ToastList({ toasts, onDismiss, dismissLabel }: Omit<ToastViewportProps, 'regionLabel'>) {
  return (
    <ul className="flex flex-col gap-2">
      {toasts.map((toast) => (
        <Toast
          key={toast.id}
          variant={toast.variant}
          message={toast.message}
          dismissLabel={dismissLabel}
          onDismiss={() => onDismiss(toast.id)}
        />
      ))}
    </ul>
  )
}

export function ToastViewport({
  toasts,
  onDismiss,
  dismissLabel,
  regionLabel,
}: ToastViewportProps) {
  const errors = toasts.filter((toast) => toast.variant === 'error')
  const notices = toasts.filter((toast) => toast.variant !== 'error')

  return (
    <section
      aria-label={regionLabel}
      className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex flex-col gap-2 sm:inset-x-auto sm:right-6 sm:bottom-6 sm:w-[380px]"
    >
      <div role="alert" aria-live="assertive" aria-atomic="false">
        <ToastList toasts={errors} onDismiss={onDismiss} dismissLabel={dismissLabel} />
      </div>
      <div role="status" aria-live="polite" aria-atomic="false">
        <ToastList toasts={notices} onDismiss={onDismiss} dismissLabel={dismissLabel} />
      </div>
    </section>
  )
}
