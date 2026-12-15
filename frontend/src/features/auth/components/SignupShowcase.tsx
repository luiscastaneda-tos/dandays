import { BrandLogo } from '@/components/atoms/BrandLogo'
import { appCopy } from '@/lib/app-copy'
import { brandAssets } from '@/lib/brand'
import { authCopy } from '@/features/auth/copy'

const { signup } = authCopy

export function SignupShowcase() {
  return (
    <>
      <div className="flex flex-col gap-1.5 px-5 pt-6 pb-5 lg:hidden">
        <BrandLogo
          {...brandAssets.wordmark}
          alt={appCopy.name}
          tone="inverse"
          size="sm"
          className="mb-2 self-start"
        />
        <p className="m-0 font-serif text-[22px] leading-[1.15]">{signup.tagline}</p>
        <span className="text-[13px] opacity-85">{signup.plan}</span>
      </div>
      <div className="hidden flex-1 flex-col justify-center gap-9 lg:flex">
        <BrandLogo
          {...brandAssets.full}
          alt={appCopy.name}
          tone="inverse"
          size="lg"
          className="self-start"
        />
        <p className="m-0 max-w-[440px] font-serif text-[40px] leading-[1.1]">{signup.tagline}</p>
        <ol className="m-0 flex max-w-[420px] list-none flex-col gap-[22px] p-0">
          {signup.steps.map((step, index) => (
            <li key={step.title} className="flex items-start gap-3.5">
              <span
                aria-hidden="true"
                className="flex size-8 flex-none items-center justify-center rounded-full bg-surface text-sm font-bold text-primary"
              >
                {index + 1}
              </span>
              <span className="flex flex-col gap-0.5">
                <span className="text-[17px] font-semibold">{step.title}</span>
                <span className="text-[15px] opacity-85">{step.text}</span>
              </span>
            </li>
          ))}
        </ol>
        <p className="m-0 text-sm opacity-80">{signup.plan}</p>
      </div>
    </>
  )
}
