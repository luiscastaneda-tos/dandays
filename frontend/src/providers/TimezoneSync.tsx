'use client'

import { useEffect } from 'react'
import { TIMEZONE_COOKIE_NAME } from '@/lib/today'

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365

function readCookie(name: string): string | null {
  const prefix = `${name}=`
  for (const part of document.cookie.split(';')) {
    const trimmed = part.trim()
    if (trimmed.startsWith(prefix)) {
      return decodeURIComponent(trimmed.slice(prefix.length))
    }
  }
  return null
}

export function TimezoneSync() {
  useEffect(() => {
    try {
      const detected = Intl.DateTimeFormat().resolvedOptions().timeZone
      if (detected === '' || readCookie(TIMEZONE_COOKIE_NAME) === detected) {
        return
      }
      const secureFlag = window.location.protocol === 'https:' ? '; secure' : ''
      document.cookie = `${TIMEZONE_COOKIE_NAME}=${encodeURIComponent(detected)}; path=/; max-age=${String(ONE_YEAR_SECONDS)}; samesite=lax${secureFlag}`
    } catch {
      return
    }
  }, [])

  return null
}
