import NextLink from 'next/link'
import { CakeIcon, MicIcon } from '@/components/atoms/icons'
import { routes } from '@/lib/routes'
import { landingCopy } from '@/features/landing/copy'

const { hero } = landingCopy
const { cards } = hero

const cardBase = 'flex flex-col gap-2.5 rounded-memo bg-surface p-3 text-ink shadow-memo'

export function LandingHero() {
  return (
    <section className="relative overflow-hidden bg-primary text-on-primary">
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-14 sm:px-8 sm:py-20 lg:grid-cols-[1.05fr_0.95fr] lg:gap-10 lg:py-24">
        <div className="flex flex-col items-start gap-6">
          <h1 className="m-0 font-serif text-[36px] leading-[1.08] font-medium tracking-[-0.02em] sm:text-[48px] lg:text-[54px]">
            {hero.title}
          </h1>
          <p className="m-0 max-w-xl text-base leading-relaxed text-on-primary/90 sm:text-lg">
            {hero.subtitle}
          </p>
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
            <NextLink
              href={routes.signup}
              className="inline-flex min-h-[52px] items-center justify-center rounded-full bg-surface px-7 text-base font-semibold text-primary no-underline transition-colors hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-surface"
            >
              {hero.primaryCta}
            </NextLink>
            <NextLink
              href={routes.login}
              className="inline-flex min-h-[52px] items-center justify-center rounded-full border border-on-primary/35 px-6 text-[15px] font-medium text-on-primary no-underline transition-colors hover:bg-on-primary/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-surface"
            >
              {hero.secondaryCta}
            </NextLink>
          </div>
          <p className="m-0 text-sm text-on-primary/80">{hero.microcopy}</p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:gap-5">
          <article className={`${cardBase} sm:-rotate-2`}>
            <div className="h-32 rounded-photo bg-linear-160 from-memo-sunset-from to-memo-sunset-to sm:h-36" />
            <span className="text-[15px] font-semibold">{cards.christmasTitle}</span>
            <span className="text-[13px] text-muted">{cards.christmasMeta}</span>
          </article>

          <article className={`${cardBase} sm:translate-y-4 sm:rotate-2`}>
            <div className="h-32 rounded-photo bg-linear-170 from-memo-field-from to-memo-field-to sm:h-36" />
            <span className="text-[15px] font-semibold">{cards.matchTitle}</span>
            <span className="text-[13px] text-muted">{cards.matchPath.join(' › ')}</span>
            <div className="flex items-center gap-2 pt-0.5">
              <span className="flex size-[26px] items-center justify-center rounded-full bg-memo-lilac text-[11px] font-bold text-primary-hover">
                MA
              </span>
              <span className="-ml-3 flex size-[26px] items-center justify-center rounded-full border-2 border-surface bg-memo-sand text-[11px] font-bold text-memo-sand-ink">
                JC
              </span>
              <span className="text-xs text-muted">{cards.matchStats}</span>
            </div>
          </article>

          <article className="hidden items-center gap-3 rounded-memo bg-surface p-3.5 text-ink shadow-memo lg:flex lg:-rotate-1">
            <span className="flex size-10 flex-none items-center justify-center rounded-full bg-primary-soft text-primary">
              <MicIcon size={18} />
            </span>
            <div className="flex flex-col gap-0.5">
              <span className="text-sm font-semibold">{cards.audioTitle}</span>
              <span className="text-xs text-muted">{cards.audioMeta}</span>
            </div>
          </article>

          <article className="hidden items-center gap-3 rounded-memo bg-surface p-3.5 text-ink shadow-memo lg:flex lg:translate-y-3 lg:rotate-1">
            <span className="flex size-10 flex-none items-center justify-center rounded-full bg-avatar-rose text-avatar-rose-ink">
              <CakeIcon size={18} />
            </span>
            <div className="flex flex-col gap-0.5">
              <span className="text-sm font-semibold">{cards.birthdayTitle}</span>
              <span className="text-xs text-muted">{cards.birthdayMeta}</span>
              <span className="text-xs text-muted">{cards.birthdayStats}</span>
            </div>
          </article>
        </div>
      </div>
    </section>
  )
}
