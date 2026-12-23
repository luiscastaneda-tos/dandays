'use client'

import { useId, type Dispatch } from 'react'
import { IconButton } from '@/components/atoms/IconButton'
import {
  CloseIcon,
  FolderIcon,
  GlobeIcon,
  LockIcon,
  UploadIcon,
  UsersIcon,
} from '@/components/atoms/icons'
import { PrivacyOptionCard } from '@/features/memories/components/PrivacyOptionCard'
import { TargetIdentity } from '@/features/memories/components/PrivacyTargetIdentity'
import { PrivacyTargetPicker } from '@/features/memories/components/PrivacyTargetPicker'
import { memoriesCopy } from '@/features/memories/copy'
import type {
  MemoryPrivacyAction,
  MemoryPrivacyState,
} from '@/features/memories/hooks/memoryPrivacy.reducer'
import { targetDisplayLabel, targetKey } from '@/features/memories/privacy-targets'
import type { MemoryUploadMode } from '@/features/memories/types'

type PrivacyUploadSectionProps = {
  open: boolean
  state: MemoryPrivacyState
  inheritedFolderName: string | null
  uploadGrantKeys: ReadonlySet<string>
  dispatch: Dispatch<MemoryPrivacyAction>
}

export function PrivacyUploadSection({
  open,
  state,
  inheritedFolderName,
  uploadGrantKeys,
  dispatch,
}: PrivacyUploadSectionProps) {
  const { privacyModal, share } = memoriesCopy
  const uploadHeadingId = useId()
  const radioGroupName = useId()

  return (
    <section className="flex flex-col gap-2.5">
      <h3
        id={uploadHeadingId}
        className="m-0 text-xs font-semibold tracking-[0.04em] text-muted uppercase"
      >
        {privacyModal.uploadHeading}
      </h3>

      <div role="radiogroup" aria-labelledby={uploadHeadingId} className="flex flex-col gap-2">
        <PrivacyOptionCard
          name={radioGroupName}
          value="only_me"
          selected={state.uploadMode === 'only_me'}
          icon={<LockIcon size={16} />}
          title={privacyModal.uploadOptions.onlyMeTitle}
          description={privacyModal.uploadOptions.onlyMeDescription}
          onSelect={() => dispatch({ type: 'set_upload_mode', uploadMode: 'only_me' })}
        />

        <PrivacyOptionCard
          name={radioGroupName}
          value="inherit"
          selected={state.uploadMode === 'inherit'}
          icon={<FolderIcon size={16} />}
          title={privacyModal.uploadOptions.inheritTitle}
          description={privacyModal.uploadOptions.inheritDescription(inheritedFolderName)}
          onSelect={() => dispatch({ type: 'set_upload_mode', uploadMode: 'inherit' })}
        />

        <PrivacyOptionCard
          name={radioGroupName}
          value="contacts"
          selected={state.uploadMode === 'contacts'}
          icon={<UsersIcon size={16} />}
          title={privacyModal.uploadOptions.contactsTitle}
          description={privacyModal.uploadOptions.contactsDescription(state.contactsCount)}
          onSelect={() => dispatch({ type: 'set_upload_mode', uploadMode: 'contacts' })}
        />

        <PrivacyOptionCard
          name={radioGroupName}
          value="selected"
          selected={state.uploadMode === 'selected'}
          icon={<UploadIcon size={16} />}
          title={privacyModal.uploadOptions.selectedTitle}
          description={privacyModal.uploadOptions.selectedDescription}
          onSelect={() =>
            dispatch({
              type: 'set_upload_mode',
              uploadMode: 'selected' satisfies MemoryUploadMode,
            })
          }
        >
          <PrivacyTargetPicker
            open={open}
            ariaLabel={`${privacyModal.uploadHeading} ${share.searchPlaceholder}`}
            excludedKeys={uploadGrantKeys}
            onSelect={(candidate) => dispatch({ type: 'add_upload_grant', target: candidate })}
          />

          {state.uploadGrants.length === 0 ? (
            <p className="m-0 rounded-xl border border-dashed border-line-soft px-3 py-3 text-center text-xs text-muted">
              {privacyModal.selectedUploadEmpty}
            </p>
          ) : (
            <ul className="m-0 flex max-h-44 list-none flex-col gap-1.5 overflow-y-auto p-0">
              {state.uploadGrants.map((target) => {
                const label = targetDisplayLabel(target)
                return (
                  <li
                    key={`upload-${targetKey(target)}`}
                    className="flex items-center justify-between gap-2 rounded-xl border border-line-soft bg-surface px-3 py-2"
                  >
                    <TargetIdentity target={target} />
                    <IconButton
                      size="sm"
                      aria-label={share.removeAccess(label)}
                      onClick={() =>
                        dispatch({
                          type: 'remove_upload_grant',
                          targetType: target.type,
                          targetId: target.id,
                        })
                      }
                    >
                      <CloseIcon size={14} />
                    </IconButton>
                  </li>
                )
              })}
            </ul>
          )}
        </PrivacyOptionCard>

        <PrivacyOptionCard
          name={radioGroupName}
          value="qr_soon"
          selected={false}
          disabled
          icon={<GlobeIcon size={16} />}
          title={privacyModal.uploadOptions.qrSoonTitle}
          badge={privacyModal.uploadOptions.qrSoonBadge}
          description={privacyModal.uploadOptions.qrSoonDescription}
          onSelect={() => {}}
        />
      </div>
    </section>
  )
}
