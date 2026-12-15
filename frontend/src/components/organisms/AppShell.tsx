import type { ReactNode } from 'react'

export type SidebarDisplayMode = 'auto' | 'expanded' | 'collapsed'

type AppShellProps = {
  sidebarHeader: ReactNode
  sidebarNav: ReactNode
  sidebarFooter: ReactNode
  sidebarMode?: SidebarDisplayMode
  mobileHeader?: ReactNode
  mobileBottomBar: ReactNode
  children: ReactNode
}

const asideWidthByMode: Record<SidebarDisplayMode, string> = {
  expanded: 'w-60',
  collapsed: 'w-[76px]',
  auto: 'w-[76px] xl:w-60',
}

const headerLayoutByMode: Record<SidebarDisplayMode, string> = {
  expanded: 'items-center justify-between px-4',
  collapsed: 'flex-col items-center px-2.5',
  auto: 'flex-col items-center px-2.5 xl:flex-row xl:justify-between xl:px-4',
}

export function AppShell({
  sidebarHeader,
  sidebarNav,
  sidebarFooter,
  sidebarMode = 'auto',
  mobileHeader,
  mobileBottomBar,
  children,
}: AppShellProps) {
  return (
    <div className="flex min-h-dvh bg-canvas text-ink">
      <aside
        className={`sticky top-0 z-30 hidden h-dvh flex-none flex-col border-r border-line-soft bg-surface transition-[width] duration-200 motion-reduce:transition-none md:flex ${asideWidthByMode[sidebarMode]}`}
      >
        <div className={`flex gap-3 pt-5 pb-4 ${headerLayoutByMode[sidebarMode]}`}>
          {sidebarHeader}
        </div>
        <div className="flex-1 overflow-visible px-2.5 py-2">{sidebarNav}</div>
        <div className="relative border-t border-line-soft p-2.5">{sidebarFooter}</div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        {mobileHeader !== undefined ? (
          <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-line-soft bg-surface/95 px-4 py-3 backdrop-blur-sm md:hidden">
            {mobileHeader}
          </header>
        ) : null}
        <main className="flex min-w-0 flex-1 flex-col pb-24 md:pb-10">
          <div className="mx-auto flex w-full max-w-[1180px] flex-1 flex-col px-4 py-6 sm:px-6 md:px-10 md:py-8">
            {children}
          </div>
        </main>
      </div>
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line-soft bg-surface/95 backdrop-blur-sm md:hidden">
        {mobileBottomBar}
      </div>
    </div>
  )
}
