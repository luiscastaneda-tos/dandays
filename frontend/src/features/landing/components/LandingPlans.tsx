import NextLink from 'next/link'
import { CheckIcon } from '@/components/atoms/icons'
import { ButtonLink } from '@/components/atoms/Link'
import { routes } from '@/lib/routes'
import { landingCopy } from '@/features/landing/copy'

const { plans, closing } = landingCopy

export function LandingPlans() {
  return (
    <>
      <section
        id="planes"
        className="scroll-mt-20 border-t border-divider-soft bg-canvas py-16 sm:py-24"
      >
        <div className="mx-auto flex max-w-6xl flex-col gap-10 px-5 sm:px-8">
          <div className="flex max-w-2xl flex-col gap-3">
            <h2 className="m-0 font-serif text-[30px] leading-tight font-medium tracking-[-0.02em] text-ink sm:text-[38px]">
              {plans.title}
            </h2>
            <p className="m-0 text-base leading-relaxed text-ink-soft sm:text-lg">
              {plans.subtitle}
            </p>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            {plans.items.map((plan) => (
              <article
                key={plan.id}
                className={`flex flex-col justify-between gap-6 rounded-card border p-7 ${
                  plan.featured
                    ? 'border-primary bg-surface ring-2 ring-primary/15'
                    : 'border-line-soft bg-surface'
                }`}
              >
                <div className="flex flex-col gap-5">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="m-0 text-xl font-semibold text-ink">{plan.name}</h3>
                    {plan.badge !== null ? (
                      <span className="rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary-strong">
                        {plan.badge}
                      </span>
                    ) : null}
                  </div>

                  <div className="flex items-baseline gap-2">
                    <span className="font-serif text-4xl font-medium tracking-[-0.02em] text-ink">
                      {plan.price}
                    </span>
                    <span className="text-sm text-muted">{plan.period}</span>
                  </div>

                  <ul className="m-0 flex list-none flex-col gap-3 p-0">
                    {plan.features.map((feature) => (
                      <li
                        key={feature}
                        className="flex items-start gap-2.5 text-[15px] text-ink-soft"
                      >
                        <span className="mt-0.5 flex size-5 flex-none items-center justify-center rounded-full bg-primary-soft text-primary">
                          <CheckIcon size={13} />
                        </span>
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <ButtonLink
                  href={routes.signup}
                  variant={plan.featured ? 'primary' : 'secondary'}
                  className="w-full"
                >
                  {plan.cta}
                </ButtonLink>
              </article>
            ))}
          </div>

          <p className="m-0 text-sm text-muted">{plans.footnote}</p>
        </div>
      </section>

      <section className="bg-primary py-16 text-on-primary sm:py-20">
        <div className="mx-auto flex max-w-4xl flex-col items-center gap-6 px-5 text-center sm:px-8">
          <h2 className="m-0 font-serif text-[32px] leading-tight font-medium tracking-[-0.02em] sm:text-[42px]">
            {closing.title}
          </h2>
          <p className="m-0 max-w-xl text-base leading-relaxed text-on-primary/90 sm:text-lg">
            {closing.subtitle}
          </p>
          <div className="flex w-full flex-col justify-center gap-3 pt-2 sm:w-auto sm:flex-row">
            <NextLink
              href={routes.signup}
              className="inline-flex min-h-[52px] items-center justify-center rounded-full bg-surface px-7 text-base font-semibold text-primary no-underline transition-colors hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-surface"
            >
              {closing.primaryCta}
            </NextLink>
            <NextLink
              href={routes.login}
              className="inline-flex min-h-[52px] items-center justify-center rounded-full border border-on-primary/35 px-7 text-[15px] font-medium text-on-primary no-underline transition-colors hover:bg-on-primary/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-surface"
            >
              {closing.secondaryCta}
            </NextLink>
          </div>
        </div>
      </section>
    </>
  )
}
