import { cookies } from 'next/headers'
import { Suspense, type ReactNode } from 'react'
import { Spinner } from '@/components/atoms/Spinner'
import { appCopy } from '@/lib/app-copy'
import { SignOutMenuItem } from '@/features/auth/components/SignOutMenuItem'
import { AppNavigationShell } from '@/features/navigation/components/AppNavigationShell'
import {
  parseSidebarPreference,
  SIDEBAR_COOKIE_NAME,
} from '@/features/navigation/sidebar-preference'
import { getUnreadNotificationsCountAction } from '@/features/notifications/actions'
import { MobileNotificationsBellLink } from '@/features/notifications/components/MobileNotificationsBellLink'
import { NotificationsBellPopover } from '@/features/notifications/components/NotificationsBellPopover'
import { GlobalAcceptLinkRequestDialog } from '@/features/persons/components/GlobalAcceptLinkRequestDialog'
import { GlobalCreatePersonDialog } from '@/features/persons/components/GlobalCreatePersonDialog'
import { ProfileGate } from '@/features/profile/components/ProfileGate'
import { LinkRequestModalProvider } from '@/providers/LinkRequestModalProvider'
import { NotificationsProvider } from '@/providers/NotificationsProvider'
import { PersonQuickCreateProvider } from '@/providers/PersonQuickCreateProvider'
import { TimezoneSync } from '@/providers/TimezoneSync'

async function ProtectedShell({ children }: { children: ReactNode }) {
  const cookieStore = await cookies()
  const initialSidebarPref = parseSidebarPreference(cookieStore.get(SIDEBAR_COOKIE_NAME)?.value)

  return (
    <ProfileGate>
      <NotificationsProvider fetchUnreadCount={getUnreadNotificationsCountAction}>
        <LinkRequestModalProvider>
          <PersonQuickCreateProvider dialog={<GlobalCreatePersonDialog />}>
            <AppNavigationShell
              initialSidebarPref={initialSidebarPref}
              signOutSlot={<SignOutMenuItem />}
              notificationsDesktopSlot={<NotificationsBellPopover />}
              notificationsMobileSlot={<MobileNotificationsBellLink />}
            >
              {children}
            </AppNavigationShell>
            <GlobalAcceptLinkRequestDialog />
            <TimezoneSync />
          </PersonQuickCreateProvider>
        </LinkRequestModalProvider>
      </NotificationsProvider>
    </ProfileGate>
  )
}

export default function ProtectedLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-canvas text-muted">
          <p role="status" className="flex items-center gap-2">
            <Spinner />
            {appCopy.loading}
          </p>
        </div>
      }
    >
      <ProtectedShell>{children}</ProtectedShell>
    </Suspense>
  )
}
