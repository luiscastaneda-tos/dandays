'use client'

import { useRouter } from 'next/navigation'
import { useTransition } from 'react'
import { Button } from '@/components/atoms/Button'

export function RetryPanel({ message, retryLabel }: { message: string; retryLabel: string }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()

  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-canvas px-4 py-3"
    >
      <p className="m-0 text-sm text-ink-soft">{message}</p>
      <Button
        variant="secondary"
        size="sm"
        loading={pending}
        onClick={() => startTransition(() => router.refresh())}
      >
        {retryLabel}
      </Button>
    </div>
  )
}
