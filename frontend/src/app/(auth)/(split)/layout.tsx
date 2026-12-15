import type { ReactNode } from 'react'
import { SplitScreen } from '@/components/organisms/SplitScreen'

export default function SplitAuthLayout({ children }: { children: ReactNode }) {
  return <SplitScreen>{children}</SplitScreen>
}
