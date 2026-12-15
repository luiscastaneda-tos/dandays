import { Avatar } from '@/components/atoms/Avatar'
import { initialsOf } from '@/lib/initials'
import { profileCopy } from '@/features/profile/copy'

type ProfilePreviewCardProps = {
  avatarUrl: string | null
  displayName: string
  username: string
}

export function ProfilePreviewCard({ avatarUrl, displayName, username }: ProfilePreviewCardProps) {
  const { edit } = profileCopy
  const initials = initialsOf(displayName)

  return (
    <section
      aria-label={edit.previewTitle}
      className="flex flex-col gap-4 rounded-card bg-primary p-5 text-on-primary shadow-sm md:p-6"
    >
      <h2 className="m-0 font-serif text-xl font-medium text-on-primary md:text-2xl">
        {edit.previewTitle}
      </h2>

      <div className="flex flex-col gap-2">
        <span className="hidden text-[11px] font-semibold tracking-[0.06em] text-on-primary/75 uppercase md:block">
          {edit.previewWhenSearched}
        </span>
        <div className="flex items-center gap-3 rounded-2xl bg-surface px-3.5 py-3 text-ink shadow-xs">
          <Avatar src={avatarUrl} alt={displayName} initials={initials} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="m-0 truncate text-sm font-semibold text-ink">{displayName}</p>
            <p className="m-0 truncate text-xs text-muted">@{username}</p>
          </div>
        </div>
      </div>

      <div className="hidden flex-col gap-2 md:flex">
        <span className="text-[11px] font-semibold tracking-[0.06em] text-on-primary/75 uppercase">
          {edit.previewWithNickname}
        </span>
        <div className="flex items-center gap-3 rounded-2xl bg-surface px-3.5 py-3 text-ink shadow-xs">
          <Avatar
            src={avatarUrl}
            alt={edit.previewNicknameExample}
            initials={initialsOf(edit.previewNicknameExample)}
            size="sm"
            tone="peach"
          />
          <div className="min-w-0 flex-1">
            <p className="m-0 truncate text-sm font-semibold text-ink">
              {edit.previewNicknameExample}
            </p>
            <p className="m-0 truncate text-xs text-muted">{edit.previewNicknameSub(username)}</p>
          </div>
        </div>
      </div>

      <p className="m-0 hidden text-xs leading-relaxed text-on-primary/85 md:block">
        {edit.previewFootnote}
      </p>
      <p className="m-0 text-xs leading-relaxed text-on-primary/85 md:hidden">
        {edit.previewMobileFootnote}
      </p>
    </section>
  )
}
