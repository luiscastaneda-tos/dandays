'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState, useTransition } from 'react'
import { Button } from '@/components/atoms/Button'
import { AlertIcon } from '@/components/atoms/icons'
import { publicMemoryCopy } from '@/features/public-memory/copy'

const { error } = publicMemoryCopy

export function PublicMemoryErrorState({ retryAfterSeconds }: { retryAfterSeconds?: number }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [remainingSeconds, setRemainingSeconds] = useState(
    retryAfterSeconds !== undefined && retryAfterSeconds > 0 ? retryAfterSeconds : 0,
  )

  useEffect(() => {
    if (remainingSeconds <= 0) {
      return
    }
    const timer = setInterval(() => {
      setRemainingSeconds((current) => (current > 1 ? current - 1 : 0))
    }, 1000)
    return () => clearInterval(timer)
  }, [remainingSeconds])

  return (
    <section
      aria-labelledby="public-memory-error-title"
      className="mx-auto flex w-full max-w-[480px] flex-col items-center gap-4 rounded-card border border-line-soft bg-surface px-6 py-12 text-center"
    >
      <div className="flex size-12 items-center justify-center rounded-full bg-danger-soft text-danger">
        <AlertIcon size={24} />
      </div>
      <div className="flex flex-col gap-1.5">
        <h1
          id="public-memory-error-title"
          className="m-0 font-serif text-[28px] leading-tight font-medium text-ink"
        >
          {error.title}
        </h1>
        <p className="m-0 text-sm text-muted">
          {remainingSeconds > 0
            ? error.rateLimitedDescription(remainingSeconds)
            : error.description}
        </p>
      </div>
      <Button
        variant="secondary"
        size="sm"
        loading={pending}
        disabled={remainingSeconds > 0}
        onClick={() => startTransition(() => router.refresh())}
      >
        {error.retry}
      </Button>
    </section>
  )
}
