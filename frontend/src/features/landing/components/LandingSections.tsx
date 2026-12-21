import {
  CalendarIcon,
  FolderIcon,
  LockIcon,
  NetworkIcon,
  ShareIcon,
  ShieldIcon,
  UsersIcon,
} from '@/components/atoms/icons'
import { landingCopy } from '@/features/landing/copy'

const { howItWorks, privacy, steps } = landingCopy

function HowItWorksIcon({ id }: { id: (typeof howItWorks.items)[number]['id'] }) {
  switch (id) {
    case 'branches':
      return <FolderIcon size={20} />
    case 'people':
      return <UsersIcon size={20} />
    case 'control':
      return <ShieldIcon size={20} />
    case 'onThisDay':
      return <CalendarIcon size={20} />
  }
}

function PrivacyRowIcon({ id }: { id: (typeof privacy.rows)[number]['id'] }) {
  switch (id) {
    case 'private':
      return <LockIcon size={18} />
    case 'inherited':
      return <NetworkIcon size={18} />
    case 'shared':
      return <ShareIcon size={18} />
  }
}

export function LandingSections() {
  return (
    <>
      <section id="como-funciona" className="scroll-mt-20 bg-surface py-16 sm:py-24">
        <div className="mx-auto flex max-w-6xl flex-col gap-10 px-5 sm:px-8">
          <div className="flex max-w-2xl flex-col gap-3">
            <h2 className="m-0 font-serif text-[30px] leading-tight font-medium tracking-[-0.02em] text-ink sm:text-[38px]">
              {howItWorks.title}
            </h2>
            <p className="m-0 text-base leading-relaxed text-ink-soft sm:text-lg">
              {howItWorks.subtitle}
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {howItWorks.items.map((item) => (
              <article
                key={item.id}
                className="flex flex-col gap-3 rounded-card border border-line-soft bg-canvas p-6"
              >
                <span className="flex size-11 items-center justify-center rounded-field bg-primary-soft text-primary">
                  <HowItWorksIcon id={item.id} />
                </span>
                <h3 className="m-0 text-lg font-semibold text-ink">{item.title}</h3>
                <p className="m-0 text-[15px] leading-relaxed text-ink-soft">{item.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section
        id="privacidad"
        className="scroll-mt-20 border-y border-divider-soft bg-canvas py-16 sm:py-24"
      >
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 sm:px-8 lg:grid-cols-[0.95fr_1.05fr]">
          <div className="flex flex-col gap-4">
            <h2 className="m-0 font-serif text-[30px] leading-tight font-medium tracking-[-0.02em] text-ink sm:text-[38px]">
              {privacy.title}
            </h2>
            <p className="m-0 text-base leading-relaxed text-ink-soft sm:text-lg">
              {privacy.subtitle}
            </p>
            <p className="m-0 pt-2 text-sm font-medium text-muted">{privacy.comingSoonNote}</p>
          </div>

          <div className="flex flex-col gap-3.5">
            {privacy.rows.map((row) => (
              <div
                key={row.id}
                className="flex items-start gap-4 rounded-card border border-line-soft bg-surface p-5"
              >
                <span className="flex size-10 flex-none items-center justify-center rounded-field bg-primary-soft text-primary">
                  <PrivacyRowIcon id={row.id} />
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-base font-semibold text-ink">{row.title}</span>
                    <span className="rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary-strong">
                      {row.badge}
                    </span>
                  </div>
                  <p className="m-0 text-sm leading-relaxed text-muted">{row.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-surface py-16 sm:py-24">
        <div className="mx-auto flex max-w-6xl flex-col gap-10 px-5 sm:px-8">
          <h2 className="m-0 font-serif text-[30px] leading-tight font-medium tracking-[-0.02em] text-ink sm:text-[38px]">
            {steps.title}
          </h2>

          <ol className="m-0 grid list-none gap-6 p-0 md:grid-cols-3">
            {steps.items.map((step) => (
              <li
                key={step.number}
                className="flex flex-col gap-3 rounded-card border border-line-soft bg-canvas p-6"
              >
                <span className="flex size-10 items-center justify-center rounded-full bg-primary text-base font-bold text-on-primary">
                  {step.number}
                </span>
                <h3 className="m-0 text-lg font-semibold text-ink">{step.title}</h3>
                <p className="m-0 text-[15px] leading-relaxed text-ink-soft">{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  )
}
