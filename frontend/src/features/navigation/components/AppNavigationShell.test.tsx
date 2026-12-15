import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { CurrentProfile } from '@/lib/api/me'
import { navigationCopy } from '@/features/navigation/copy'
import { SIDEBAR_COOKIE_NAME } from '@/features/navigation/sidebar-preference'
import { ProfileProvider } from '@/providers/ProfileProvider'

const { usePathnameMock } = vi.hoisted(() => ({
  usePathnameMock: vi.fn(() => '/personas'),
}))

vi.mock('next/navigation', () => ({
  usePathname: usePathnameMock,
}))

import { AppNavigationShell } from '@/features/navigation/components/AppNavigationShell'

const sampleProfile: CurrentProfile = {
  id: 'u-1',
  username: 'ana.ruiz',
  displayName: 'Ana Ruiz',
  avatarUrl: null,
  createdAt: '2025-03-04T18:20:00.000Z',
  account: {
    id: 'acc-1',
    name: 'Ana Ruiz',
    plan: { key: 'free', name: 'Gratis' },
    storage: { usedBytes: 214748365, limitBytes: 1073741824 },
  },
}

describe('AppNavigationShell', () => {
  it('highlights the active route, toggles sidebar with cookie persistence, and opens the account menu', async () => {
    const user = userEvent.setup()

    render(
      <ProfileProvider profile={sampleProfile}>
        <AppNavigationShell
          initialSidebarPref="expanded"
          signOutSlot={<button type="submit">{navigationCopy.accountMenu.signOut}</button>}
          notificationsDesktopSlot={<button type="button">Avisos</button>}
          notificationsMobileSlot={<button type="button">Avisos móvil</button>}
        >
          <div>Contenido</div>
        </AppNavigationShell>
      </ProfileProvider>,
    )

    const personsLinks = screen.getAllByRole('link', { name: navigationCopy.items.persons })
    expect(personsLinks[0]).toHaveAttribute('aria-current', 'page')

    const collapseButton = screen.getByRole('button', { name: navigationCopy.collapseSidebar })
    expect(collapseButton).toHaveAttribute('aria-expanded', 'true')
    await user.click(collapseButton)
    expect(screen.getByRole('button', { name: navigationCopy.expandSidebar })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
    expect(document.cookie).toContain(`${SIDEBAR_COOKIE_NAME}=collapsed`)

    const triggers = screen.getAllByRole('button', {
      name: navigationCopy.accountMenu.triggerLabel,
    })
    await user.click(triggers[0]!)

    expect(screen.getByText('Plan Gratis')).toBeInTheDocument()
    expect(screen.getByText('204.8 MB de 1 GB usados')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: navigationCopy.accountMenu.signOut }),
    ).toBeInTheDocument()
  })
})
