'use client'

import NextLink from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Avatar } from '@/components/atoms/Avatar'
import { BrandLogo } from '@/components/atoms/BrandLogo'
import {
  ChevronUpDownIcon,
  HomeIcon,
  PanelLeftIcon,
  PhotoIcon,
  UsersIcon,
} from '@/components/atoms/icons'
import { UnstyledButton } from '@/components/atoms/UnstyledButton'
import { Modal } from '@/components/molecules/Modal'
import { AppShell } from '@/components/organisms/AppShell'
import { appCopy } from '@/lib/app-copy'
import { brandAssets } from '@/lib/brand'
import { initialsOf } from '@/lib/initials'
import { routes } from '@/lib/routes'
import { AccountMenuContent } from '@/features/navigation/components/AccountMenuContent'
import { navigationCopy } from '@/features/navigation/copy'
import {
  persistSidebarPreference,
  type SidebarPreference,
} from '@/features/navigation/sidebar-preference'
import { useProfile } from '@/providers/ProfileProvider'

const DESKTOP_EXPANDED_MIN_WIDTH = 1280

type AppNavigationShellProps = {
  initialSidebarPref?: SidebarPreference
  signOutSlot: ReactNode
  notificationsDesktopSlot: ReactNode
  notificationsMobileSlot: ReactNode
  children: ReactNode
}

type OpenMenuState = {
  surface: 'desktop' | 'mobile'
  pathname: string
} | null

function isRouteActive(pathname: string, href: string): boolean {
  if (href === routes.home) {
    return pathname === routes.home
  }
  return pathname === href || pathname.startsWith(`${href}/`)
}

function SidebarTooltip({ label, mode }: { label: string; mode: SidebarPreference }) {
  if (mode === 'expanded') {
    return null
  }
  return (
    <span
      role="tooltip"
      className={`pointer-events-none absolute top-1/2 left-full z-50 ml-3 -translate-y-1/2 whitespace-nowrap rounded-lg bg-ink px-2.5 py-1 text-xs font-medium text-surface opacity-0 shadow-sm transition-opacity duration-150 motion-reduce:transition-none group-hover:opacity-100 group-focus-visible:opacity-100 ${
        mode === 'auto' ? 'xl:hidden' : ''
      }`}
    >
      {label}
    </span>
  )
}

export function AppNavigationShell({
  initialSidebarPref = 'auto',
  signOutSlot,
  notificationsDesktopSlot,
  notificationsMobileSlot,
  children,
}: AppNavigationShellProps) {
  const pathname = usePathname()
  const profile = useProfile()
  const [openMenu, setOpenMenu] = useState<OpenMenuState>(null)
  const [sidebarPref, setSidebarPref] = useState<SidebarPreference>(initialSidebarPref)
  const desktopMenuRef = useRef<HTMLDivElement | null>(null)

  const desktopMenuOpen = openMenu?.surface === 'desktop' && openMenu.pathname === pathname
  const mobileMenuOpen = openMenu?.surface === 'mobile' && openMenu.pathname === pathname

  useEffect(() => {
    if (!desktopMenuOpen) {
      return
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpenMenu(null)
      }
    }
    function handlePointerDown(event: MouseEvent) {
      if (
        desktopMenuRef.current !== null &&
        !desktopMenuRef.current.contains(event.target as Node)
      ) {
        setOpenMenu(null)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    document.addEventListener('mousedown', handlePointerDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('mousedown', handlePointerDown)
    }
  }, [desktopMenuOpen])

  function handleToggleSidebar() {
    const currentlyCollapsed =
      sidebarPref === 'collapsed' ||
      (sidebarPref === 'auto' &&
        typeof window !== 'undefined' &&
        window.innerWidth < DESKTOP_EXPANDED_MIN_WIDTH)
    const nextPref: 'expanded' | 'collapsed' = currentlyCollapsed ? 'expanded' : 'collapsed'
    setSidebarPref(nextPref)
    persistSidebarPreference(nextPref)
  }

  const homeActive = isRouteActive(pathname, routes.home)
  const personsActive = isRouteActive(pathname, routes.persons)
  const memoriesActive = isRouteActive(pathname, routes.memories)
  const initials = initialsOf(profile.displayName)

  const navLinkLayout =
    sidebarPref === 'expanded'
      ? 'justify-start gap-3 px-3'
      : sidebarPref === 'collapsed'
        ? 'justify-center px-2'
        : 'justify-center px-2 xl:justify-start xl:gap-3 xl:px-3'

  const navLabelVisibility =
    sidebarPref === 'expanded'
      ? ''
      : sidebarPref === 'collapsed'
        ? 'sr-only'
        : 'sr-only xl:not-sr-only'

  const popoverPosition =
    sidebarPref === 'expanded'
      ? 'bottom-full left-0 mb-2'
      : sidebarPref === 'collapsed'
        ? 'bottom-0 left-full ml-3'
        : 'bottom-0 left-full ml-3 xl:bottom-full xl:left-0 xl:mb-2 xl:ml-0'

  const accountTriggerLayout =
    sidebarPref === 'expanded'
      ? 'justify-start gap-2.5 border-line-soft bg-surface px-2.5 py-2'
      : sidebarPref === 'collapsed'
        ? 'justify-center border-transparent p-1.5'
        : 'justify-center border-transparent p-1.5 xl:justify-start xl:gap-2.5 xl:border-line-soft xl:bg-surface xl:px-2.5 xl:py-2'

  const accountDetailsVisibility =
    sidebarPref === 'expanded'
      ? 'flex min-w-0 flex-1 items-center gap-2'
      : sidebarPref === 'collapsed'
        ? 'hidden'
        : 'hidden xl:flex xl:min-w-0 xl:flex-1 xl:items-center xl:gap-2'

  const toggleButtonLayout =
    sidebarPref === 'expanded'
      ? 'justify-start gap-2.5 px-1.5'
      : sidebarPref === 'collapsed'
        ? 'justify-center px-1'
        : 'justify-center px-1 xl:justify-start xl:gap-2.5 xl:px-1.5'

  const toggleLabel =
    sidebarPref === 'collapsed' ? navigationCopy.expandSidebar : navigationCopy.collapseSidebar

  const toggleExpandedAttr =
    sidebarPref === 'expanded' ? true : sidebarPref === 'collapsed' ? false : undefined

  const navItems = [
    {
      href: routes.home,
      label: navigationCopy.items.home,
      active: homeActive,
      icon: <HomeIcon size={19} className="flex-none" />,
    },
    {
      href: routes.persons,
      label: navigationCopy.items.persons,
      active: personsActive,
      icon: <UsersIcon size={19} className="flex-none" />,
    },
    {
      href: routes.memories,
      label: navigationCopy.items.memories,
      active: memoriesActive,
      icon: <PhotoIcon size={19} className="flex-none" />,
    },
  ] as const

  const sidebarHeader = (
    <>
      <NextLink
        href={routes.home}
        aria-label={appCopy.name}
        title={appCopy.name}
        className="inline-flex items-center rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        {sidebarPref === 'expanded' ? (
          <BrandLogo {...brandAssets.full} alt={appCopy.name} size="lg" />
        ) : sidebarPref === 'collapsed' ? (
          <BrandLogo {...brandAssets.symbol} alt={appCopy.name} size="lg" />
        ) : (
          <>
            <BrandLogo
              {...brandAssets.full}
              alt={appCopy.name}
              size="lg"
              className="hidden xl:block"
            />
            <BrandLogo
              {...brandAssets.symbol}
              alt={appCopy.name}
              size="lg"
              className="block xl:hidden"
            />
          </>
        )}
      </NextLink>
      <div className="flex items-center justify-center">{notificationsDesktopSlot}</div>
    </>
  )

  const sidebarNav = (
    <nav aria-label={navigationCopy.mainNavLabel} className="flex flex-col gap-1">
      {navItems.map((item) => (
        <NextLink
          key={item.href}
          href={item.href}
          aria-current={item.active ? 'page' : undefined}
          className={`group relative flex items-center rounded-xl py-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${navLinkLayout} ${
            item.active
              ? 'bg-primary-soft text-primary-strong'
              : 'text-ink-soft hover:bg-surface-hover hover:text-ink'
          }`}
        >
          {item.icon}
          <span className={navLabelVisibility}>{item.label}</span>
          <SidebarTooltip label={item.label} mode={sidebarPref} />
        </NextLink>
      ))}
    </nav>
  )

  const sidebarFooter = (
    <div className="flex flex-col gap-2.5">
      <UnstyledButton
        aria-expanded={toggleExpandedAttr}
        aria-label={toggleLabel}
        onClick={handleToggleSidebar}
        className={`group relative flex w-full items-center rounded-xl py-1 text-left text-xs font-medium text-muted transition-colors hover:text-ink ${toggleButtonLayout}`}
      >
        <span className="flex size-8 flex-none items-center justify-center rounded-xl border border-line-soft bg-surface text-ink-soft transition-colors group-hover:border-line group-hover:bg-surface-hover group-hover:text-ink">
          <PanelLeftIcon size={17} />
        </span>
        <span className={navLabelVisibility}>{navigationCopy.collapseSidebar}</span>
        <SidebarTooltip label={navigationCopy.expandSidebar} mode={sidebarPref} />
      </UnstyledButton>

      <div ref={desktopMenuRef} className="relative">
        {desktopMenuOpen ? (
          <div
            role="dialog"
            aria-label={navigationCopy.accountMenu.triggerLabel}
            className={`absolute z-40 w-72 rounded-card border border-line-soft bg-surface p-4 shadow-memo ${popoverPosition}`}
          >
            <AccountMenuContent signOutSlot={signOutSlot} onNavigate={() => setOpenMenu(null)} />
          </div>
        ) : null}
        <UnstyledButton
          aria-expanded={desktopMenuOpen}
          aria-label={navigationCopy.accountMenu.triggerLabel}
          onClick={() =>
            setOpenMenu((current) =>
              current?.surface === 'desktop' && current.pathname === pathname
                ? null
                : { surface: 'desktop', pathname },
            )
          }
          className={`group relative flex w-full items-center rounded-2xl border text-left transition-colors ${accountTriggerLayout} ${
            desktopMenuOpen
              ? 'border-primary/40 bg-primary-soft/50'
              : 'hover:bg-surface-hover'
          }`}
        >
          <Avatar
            src={profile.avatarUrl}
            alt={profile.displayName}
            initials={initials}
            size="xs"
          />
          <div className={accountDetailsVisibility}>
            <div className="min-w-0 flex-1">
              <p className="m-0 truncate text-sm font-semibold text-ink">{profile.displayName}</p>
              <p className="m-0 truncate text-xs text-muted">@{profile.username}</p>
            </div>
            <ChevronUpDownIcon className="flex-none text-muted" />
          </div>
          <SidebarTooltip label={profile.displayName} mode={sidebarPref} />
        </UnstyledButton>
      </div>
    </div>
  )

  const mobileHeader = (
    <>
      <NextLink
        href={routes.home}
        aria-label={appCopy.name}
        className="inline-flex items-center rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <BrandLogo {...brandAssets.full} alt={appCopy.name} size="md" />
      </NextLink>
      {notificationsMobileSlot}
    </>
  )

  const mobileBottomBar = (
    <>
      <nav aria-label={navigationCopy.mobileNavLabel} className="grid grid-cols-4 px-2 py-1.5">
        <NextLink
          href={routes.home}
          aria-current={homeActive ? 'page' : undefined}
          className={`flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] font-medium transition-colors ${
            homeActive ? 'text-primary' : 'text-muted'
          }`}
        >
          <HomeIcon size={20} />
          <span>{navigationCopy.items.home}</span>
        </NextLink>
        <NextLink
          href={routes.persons}
          aria-current={personsActive ? 'page' : undefined}
          className={`flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] font-medium transition-colors ${
            personsActive ? 'text-primary' : 'text-muted'
          }`}
        >
          <UsersIcon size={20} />
          <span>{navigationCopy.items.persons}</span>
        </NextLink>
        <NextLink
          href={routes.memories}
          aria-current={memoriesActive ? 'page' : undefined}
          className={`flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] font-medium transition-colors ${
            memoriesActive ? 'text-primary' : 'text-muted'
          }`}
        >
          <PhotoIcon size={20} />
          <span>{navigationCopy.items.memories}</span>
        </NextLink>
        <UnstyledButton
          aria-expanded={mobileMenuOpen}
          aria-label={navigationCopy.accountMenu.triggerLabel}
          onClick={() => setOpenMenu({ surface: 'mobile', pathname })}
          className={`flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] font-medium transition-colors ${
            mobileMenuOpen ? 'text-primary' : 'text-muted'
          }`}
        >
          <Avatar
            src={profile.avatarUrl}
            alt={profile.displayName}
            initials={initials}
            size="xs"
            className="size-6 text-[10px]"
          />
          <span>{navigationCopy.items.you}</span>
        </UnstyledButton>
      </nav>
      <Modal
        open={mobileMenuOpen}
        ariaLabel={navigationCopy.accountMenu.triggerLabel}
        closeLabel={navigationCopy.accountMenu.closeLabel}
        onClose={() => setOpenMenu(null)}
        size="sm"
      >
        <AccountMenuContent signOutSlot={signOutSlot} onNavigate={() => setOpenMenu(null)} />
      </Modal>
    </>
  )

  return (
    <AppShell
      sidebarHeader={sidebarHeader}
      sidebarNav={sidebarNav}
      sidebarFooter={sidebarFooter}
      sidebarMode={sidebarPref}
      mobileHeader={mobileHeader}
      mobileBottomBar={mobileBottomBar}
    >
      {children}
    </AppShell>
  )
}
