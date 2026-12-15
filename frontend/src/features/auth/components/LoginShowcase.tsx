import { BrandLogo } from '@/components/atoms/BrandLogo'
import { MicIcon } from '@/components/atoms/icons'
import { appCopy } from '@/lib/app-copy'
import { brandAssets } from '@/lib/brand'
import { authCopy } from '@/features/auth/copy'

const { login } = authCopy
const { showcase } = login

const memoCard = 'absolute flex gap-2.5 rounded-memo bg-surface text-ink shadow-memo'

function DesktopMemories() {
  return (
    <div aria-hidden="true" className="relative h-[380px]">
      <div className={`${memoCard} top-10 left-[4%] w-[230px] -rotate-6 flex-col p-2.5 pb-3.5`}>
        <div className="h-[150px] rounded-photo bg-linear-160 from-memo-sunset-from to-memo-sunset-to" />
        <span className="text-[15px] font-semibold">{showcase.christmasTitle}</span>
        <span className="text-[13px] text-muted">{showcase.christmasMeta}</span>
      </div>
      <div className={`${memoCard} top-0 left-[36%] w-[250px] rotate-4 flex-col p-2.5 pb-3.5`}>
        <div className="h-[170px] rounded-photo bg-linear-170 from-memo-field-from to-memo-field-to" />
        <span className="text-[15px] font-semibold">{showcase.matchTitle}</span>
        <span className="flex items-center gap-1.5 text-[13px] text-muted">
          {showcase.matchPath.join(' › ')}
        </span>
        <span className="flex items-center gap-2">
          <span className="flex size-[26px] items-center justify-center rounded-full bg-memo-lilac text-[11px] font-bold text-primary-hover">
            MA
          </span>
          <span className="-ml-3 flex size-[26px] items-center justify-center rounded-full border-2 border-surface bg-memo-sand text-[11px] font-bold text-memo-sand-ink">
            JC
          </span>
          <span className="text-[13px] text-muted">{showcase.matchStats}</span>
        </span>
      </div>
      <div
        className={`${memoCard} top-[250px] left-[14%] w-[210px] -rotate-2 flex-row items-center p-3`}
      >
        <span className="flex size-10 flex-none items-center justify-center rounded-full bg-primary-soft text-primary">
          <MicIcon size={18} />
        </span>
        <span className="flex flex-col gap-0.5">
          <span className="text-sm font-semibold">{showcase.audioTitle}</span>
          <span className="text-xs text-muted">{showcase.audioMeta}</span>
        </span>
      </div>
    </div>
  )
}

function MobilePhotos() {
  return (
    <>
      <div
        aria-hidden="true"
        className="absolute top-[18px] -right-[18px] h-[92px] w-[120px] rotate-8 rounded-field border-[6px] border-surface bg-linear-170 from-memo-field-from to-memo-field-to shadow-memo"
      />
      <div
        aria-hidden="true"
        className="absolute top-10 right-[70px] h-[76px] w-24 -rotate-7 rounded-photo border-[5px] border-surface bg-linear-160 from-memo-sunset-from to-memo-sunset-to shadow-memo"
      />
    </>
  )
}

export function LoginShowcase() {
  return (
    <>
      <div className="relative flex h-[168px] flex-col justify-between px-5 py-6 lg:hidden">
        <MobilePhotos />
        <BrandLogo
          {...brandAssets.wordmark}
          alt={appCopy.name}
          tone="inverse"
          size="sm"
          className="relative self-start"
        />
        <p className="relative m-0 max-w-[200px] font-serif text-[22px] leading-[1.15]">
          {login.tagline}
        </p>
      </div>
      <div className="hidden flex-1 flex-col justify-between gap-10 lg:flex">
        <div className="flex flex-col gap-8">
          <BrandLogo
            {...brandAssets.full}
            alt={appCopy.name}
            tone="inverse"
            size="lg"
            className="self-start"
          />
          <p className="m-0 max-w-[420px] font-serif text-[40px] leading-[1.1]">{login.tagline}</p>
        </div>
        <DesktopMemories />
        <p className="m-0 max-w-[380px] text-[15px] opacity-85">{login.pitch}</p>
      </div>
    </>
  )
}
