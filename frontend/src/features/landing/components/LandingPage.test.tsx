import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { routes } from '@/lib/routes'
import { LandingPage } from '@/features/landing/components/LandingPage'
import { landingCopy } from '@/features/landing/copy'

describe('LandingPage', () => {
  it('renders hero, feature, privacy, steps, plans, closing CTA, and footer sections', () => {
    render(<LandingPage />)

    expect(
      screen.getByRole('heading', { level: 1, name: landingCopy.hero.title }),
    ).toBeInTheDocument()
    expect(screen.getByText(landingCopy.hero.subtitle)).toBeInTheDocument()
    expect(screen.getByText(landingCopy.hero.microcopy)).toBeInTheDocument()

    expect(screen.getByText(landingCopy.hero.cards.christmasTitle)).toBeInTheDocument()
    expect(screen.getByText(landingCopy.hero.cards.matchTitle)).toBeInTheDocument()
    expect(screen.getByText(landingCopy.hero.cards.audioTitle)).toBeInTheDocument()
    expect(screen.getByText(landingCopy.hero.cards.birthdayTitle)).toBeInTheDocument()

    expect(
      screen.getByRole('heading', { level: 2, name: landingCopy.howItWorks.title }),
    ).toBeInTheDocument()
    for (const item of landingCopy.howItWorks.items) {
      expect(screen.getByText(item.title)).toBeInTheDocument()
    }

    expect(
      screen.getByRole('heading', { level: 2, name: landingCopy.privacy.title }),
    ).toBeInTheDocument()
    for (const row of landingCopy.privacy.rows) {
      expect(screen.getByText(row.badge)).toBeInTheDocument()
    }
    expect(screen.getByText(landingCopy.privacy.comingSoonNote)).toBeInTheDocument()

    expect(
      screen.getByRole('heading', { level: 2, name: landingCopy.steps.title }),
    ).toBeInTheDocument()
    for (const step of landingCopy.steps.items) {
      expect(screen.getByText(step.title)).toBeInTheDocument()
    }

    expect(
      screen.getByRole('heading', { level: 2, name: landingCopy.plans.title }),
    ).toBeInTheDocument()
    for (const plan of landingCopy.plans.items) {
      expect(screen.getByText(plan.name)).toBeInTheDocument()
      expect(screen.getByText(plan.price)).toBeInTheDocument()
    }
    expect(screen.getByText('Para tu familia')).toBeInTheDocument()
    expect(screen.getByText(landingCopy.plans.footnote)).toBeInTheDocument()

    expect(
      screen.getByRole('heading', { level: 2, name: landingCopy.closing.title }),
    ).toBeInTheDocument()
    expect(screen.getByText(landingCopy.footer.copyright)).toBeInTheDocument()
  })

  it('links CTAs to signup and login routes and keeps pending footer labels as non-links', () => {
    render(<LandingPage />)

    const signupLinks = screen
      .getAllByRole('link', {
        name: /crear cuenta|elegir personal|elegir familiar/i,
      })
      .map((link) => link.getAttribute('href'))
    expect(signupLinks.length).toBeGreaterThanOrEqual(6)
    expect(signupLinks.every((href) => href === routes.signup)).toBe(true)

    const loginLinks = screen
      .getAllByRole('link', { name: /iniciar sesión/i })
      .map((link) => link.getAttribute('href'))
    expect(loginLinks.length).toBeGreaterThanOrEqual(3)
    expect(loginLinks.every((href) => href === routes.login)).toBe(true)

    expect(screen.getByRole('link', { name: landingCopy.header.howItWorks })).toHaveAttribute(
      'href',
      '#como-funciona',
    )
    expect(screen.getByRole('link', { name: landingCopy.header.privacy })).toHaveAttribute(
      'href',
      '#privacidad',
    )
    expect(screen.getByRole('link', { name: landingCopy.header.plans })).toHaveAttribute(
      'href',
      '#planes',
    )

    for (const label of landingCopy.footer.pendingLinks) {
      const element = screen.getByText(label)
      expect(element.tagName).toBe('SPAN')
      expect(element).toHaveAttribute('title', landingCopy.footer.comingSoonTitle)
    }
  })
})
