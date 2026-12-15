import { BrandLogo } from '@/components/atoms/BrandLogo'
import { appCopy } from '@/lib/app-copy'
import { brandAssets } from '@/lib/brand'
import { profileCopy } from '@/features/profile/copy'

const { aside } = profileCopy

const toneStyles = {
  lilac: 'bg-primary-soft text-primary',
  sand: 'bg-memo-sand text-memo-sand-ink',
} as const

export function ProfilePreviewAside({ titleId }: { titleId: string }) {
  return (
    <>
      <BrandLogo
        {...brandAssets.full}
        alt={appCopy.name}
        tone="inverse"
        size="md"
        className="mb-2 self-start"
      />
      <h2 id={titleId} className="m-0 font-serif text-[26px] leading-[1.15] font-normal">
        {aside.title}
      </h2>
      <p className="m-0 text-[15px] opacity-90">{aside.text}</p>
      <ul className="m-0 mt-1.5 flex list-none flex-col gap-2.5 p-0">
        {aside.examples.map((example) => (
          <li
            key={example.name}
            className="flex items-center gap-3 rounded-2xl bg-surface px-3.5 py-3 text-ink"
          >
            <span
              aria-hidden="true"
              className={`flex size-10 flex-none items-center justify-center rounded-full font-bold ${toneStyles[example.tone]}`}
            >
              {example.initials}
            </span>
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="font-semibold">{example.name}</span>
              <span className="text-[13px] text-muted">{example.context}</span>
            </span>
          </li>
        ))}
      </ul>
    </>
  )
}
