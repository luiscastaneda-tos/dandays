'use client'

import { useRouter } from 'next/navigation'
import { useEffect, type ReactNode } from 'react'
import { createSupabaseBrowserClient } from '@/lib/supabase/client'

export function AuthStateListener({ children }: { children: ReactNode }) {
  const router = useRouter()

  useEffect(() => {
    const supabase = createSupabaseBrowserClient()
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        router.refresh()
      }
    })
    return () => {
      data.subscription.unsubscribe()
    }
  }, [router])

  return children
}
