'use client'

import { useEffect, useState } from 'react'
import { checkUsernameAvailabilityAction } from '@/features/profile/actions'
import { isValidUsername, normalizeUsername } from '@/features/profile/schemas'

const DEBOUNCE_MS = 400

export type UsernameAvailabilityStatus =
  'empty' | 'current' | 'invalid' | 'checking' | 'available' | 'taken' | 'unknown'

export type UsernameAvailabilityState = {
  status: UsernameAvailabilityStatus
  suggestions: readonly string[]
}

type CheckResult = {
  key: string
  available: boolean | null
  suggestions: readonly string[]
}

type UseUsernameAvailabilityOptions = {
  currentUsername?: string
  refreshNonce?: number
}

export function useUsernameAvailability(
  value: string,
  options?: UseUsernameAvailabilityOptions,
): UsernameAvailabilityState {
  const username = normalizeUsername(value)
  const normalizedCurrent =
    options?.currentUsername === undefined ? null : normalizeUsername(options.currentUsername)
  const isCurrent = normalizedCurrent !== null && username === normalizedCurrent
  const valid = isValidUsername(username)
  const nonce = options?.refreshNonce ?? 0
  const checkKey = `${username}:${String(nonce)}`
  const [result, setResult] = useState<CheckResult | null>(null)

  useEffect(() => {
    if (!valid || isCurrent) {
      return
    }
    let active = true
    const timer = window.setTimeout(() => {
      void checkUsernameAvailabilityAction(username)
        .then((response) => {
          if (active) {
            setResult({
              key: checkKey,
              available: response === null ? null : response.available,
              suggestions: response?.suggestions ?? [],
            })
          }
        })
        .catch(() => {
          if (active) {
            setResult({ key: checkKey, available: null, suggestions: [] })
          }
        })
    }, DEBOUNCE_MS)
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [username, valid, isCurrent, checkKey])

  if (username === '') {
    return { status: 'empty', suggestions: [] }
  }
  if (isCurrent) {
    return { status: 'current', suggestions: [] }
  }
  if (!valid) {
    return { status: 'invalid', suggestions: [] }
  }
  if (result?.key !== checkKey) {
    return { status: 'checking', suggestions: [] }
  }
  if (result.available === null) {
    return { status: 'unknown', suggestions: [] }
  }
  return result.available
    ? { status: 'available', suggestions: [] }
    : { status: 'taken', suggestions: result.suggestions }
}
