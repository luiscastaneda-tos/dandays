'use client'

import { useId, type Dispatch } from 'react'
import { Button } from '@/components/atoms/Button'
import { Chip, RemovableChip } from '@/components/atoms/Chip'
import {
  AlertIcon,
  FolderIcon,
  GlobeIcon,
  LockIcon,
  UserIcon,
  UsersIcon,
} from '@/components/atoms/icons'
import { AvatarStack } from '@/components/molecules/AvatarStack'
import { SelectField } from '@/components/molecules/SelectField'
import { PrivacyOptionCard } from '@/features/memories/components/PrivacyOptionCard'
import { PrivacySelectedViewers } from '@/features/memories/components/PrivacySelectedViewers'
import { TargetIdentity } from '@/features/memories/components/PrivacyTargetIdentity'
import { PrivacyTargetPicker } from '@/features/memories/components/PrivacyTargetPicker'
import { memoriesCopy } from '@/features/memories/copy'
import type {
  MemoryPrivacyAction,
  MemoryPrivacyState,
} from '@/features/memories/hooks/memoryPrivacy.reducer'
import { targetDisplayLabel, targetKey } from '@/features/memories/privacy-targets'
import type { GrantTargetItem, MemoryViewMode } from '@/features/memories/types'

type InheritedPersonPreview = {
  id: string
  label: string
  avatarUrl: string | null
}

type PrivacyViewSectionProps = {
  open: boolean
  state: MemoryPrivacyState
  contactsLocked: boolean
  inheritedFolder: { id: string; name: string } | null
  inheritedPeoplePreview: InheritedPersonPreview[]
  viewGrantKeys: ReadonlySet<string>
  selectedViewExcludedKeys: ReadonlySet<string>
  unpinnedViewGrants: GrantTargetItem[]
  dispatch: Dispatch<MemoryPrivacyAction>
}

export function PrivacyViewSection({
  open,
  state,
  contactsLocked,
  inheritedFolder,
  inheritedPeoplePreview,
  viewGrantKeys,
  selectedViewExcludedKeys,
  unpinnedViewGrants,
  dispatch,
}: PrivacyViewSectionProps) {
  const { privacy, privacyModal, share } = memoriesCopy
  const viewHeadingId = useId()
  const radioGroupName = useId()
  const publicBaseSelectId = useId()

  const selectedViewersBlock = (
    <PrivacySelectedViewers
      open={open}
      uploadMode={state.uploadMode}
      uploadGrants={state.uploadGrants}
      unpinnedViewGrants={unpinnedViewGrants}
      excludedKeys={selectedViewExcludedKeys}
      onAddViewGrant={(candidate) => dispatch({ type: 'add_view_grant', target: candidate })}
      onRemoveViewGrant={(targetType, targetId) =>
        dispatch({ type: 'remove_view_grant', targetType, targetId })
      }
    />
  )

  return (
    <section className="flex flex-col gap-2.5">
      <h3
        id={viewHeadingId}
        className="m-0 text-xs font-semibold tracking-[0.04em] text-muted uppercase"
      >
        {privacyModal.viewHeading}
      </h3>

      <div role="radiogroup" aria-labelledby={viewHeadingId} className="flex flex-col gap-2">
        <PrivacyOptionCard
          name={radioGroupName}
          value="only_me"
          selected={!state.isPublic && state.viewMode === 'only_me'}
          disabled={contactsLocked}
          disabledReason={privacyModal.contactsLockReason}
          icon={<LockIcon size={16} />}
          title={privacyModal.viewOptions.onlyMeTitle}
          description={privacyModal.viewOptions.onlyMeDescription}
          onSelect={() => dispatch({ type: 'set_view_option', option: 'only_me' })}
        />

        <PrivacyOptionCard
          name={radioGroupName}
          value="inherit"
          selected={!state.isPublic && state.viewMode === 'inherit'}
          disabled={contactsLocked}
          disabledReason={privacyModal.contactsLockReason}
          icon={<FolderIcon size={16} />}
          title={privacyModal.viewOptions.inheritTitle}
          description={privacyModal.viewOptions.inheritDescription}
          onSelect={() => dispatch({ type: 'set_view_option', option: 'inherit' })}
        >
          {inheritedFolder !== null ? (
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  {state.inherited.count > 0 && inheritedPeoplePreview.length > 0 ? (
                    <AvatarStack
                      items={inheritedPeoplePreview}
                      totalCount={state.inherited.count}
                      ariaLabel={privacy.viewersLabel(
                        inheritedPeoplePreview.map((item) => item.label),
                        state.inherited.count,
                      )}
                    />
                  ) : null}
                  <span className="text-xs font-medium text-ink-soft">
                    {privacyModal.inheritFolderSummary(inheritedFolder.name, state.inherited.count)}
                  </span>
                </div>
                {state.inherited.preview.length > 0 ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => dispatch({ type: 'toggle_inherited_preview' })}
                    className="min-h-0 px-2 py-0.5 text-xs"
                  >
                    {state.showInherited ? share.hideInherited : share.showInherited}
                  </Button>
                ) : null}
              </div>

              {state.showInherited ? (
                <ul className="m-0 flex max-h-36 list-none flex-col gap-1.5 overflow-y-auto rounded-xl bg-surface p-2 opacity-85">
                  {state.inherited.preview.map((item) => (
                    <li key={targetKey(item)} className="py-0.5">
                      <TargetIdentity target={item} />
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : (
            <p className="m-0 text-xs text-muted">{privacyModal.inheritNoFolderSummary}</p>
          )}

          <div className="flex flex-col gap-2">
            {state.viewGrants.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-medium text-ink-soft">
                  {privacyModal.inheritExtrasLabel}
                </span>
                {state.viewGrants.map((target) => {
                  const label = targetDisplayLabel(target)
                  return (
                    <RemovableChip
                      key={targetKey(target)}
                      label={label}
                      removeLabel={share.removeAccess(label)}
                      onRemove={() =>
                        dispatch({
                          type: 'remove_view_grant',
                          targetType: target.type,
                          targetId: target.id,
                        })
                      }
                    />
                  )
                })}
              </div>
            ) : null}

            {state.showInheritExtrasSearch ? (
              <PrivacyTargetPicker
                open={open}
                ariaLabel={share.searchPlaceholder}
                excludedKeys={viewGrantKeys}
                onSelect={(candidate) => dispatch({ type: 'add_view_grant', target: candidate })}
              />
            ) : (
              <div>
                <Chip
                  variant="dashed"
                  size="sm"
                  onClick={() => dispatch({ type: 'open_inherit_extras_search' })}
                >
                  {privacyModal.inheritAddMore}
                </Chip>
              </div>
            )}
          </div>
        </PrivacyOptionCard>

        <PrivacyOptionCard
          name={radioGroupName}
          value="contacts"
          selected={!state.isPublic && state.viewMode === 'contacts'}
          icon={<UsersIcon size={16} />}
          title={privacyModal.viewOptions.contactsTitle}
          description={privacyModal.viewOptions.contactsDescription(state.contactsCount)}
          onSelect={() => dispatch({ type: 'set_view_option', option: 'contacts' })}
        />

        <PrivacyOptionCard
          name={radioGroupName}
          value="selected"
          selected={!state.isPublic && state.viewMode === 'selected'}
          disabled={contactsLocked}
          disabledReason={privacyModal.contactsLockReason}
          icon={<UserIcon size={16} />}
          title={privacyModal.viewOptions.selectedTitle}
          description={privacyModal.viewOptions.selectedDescription}
          onSelect={() => dispatch({ type: 'set_view_option', option: 'selected' })}
        >
          {selectedViewersBlock}
        </PrivacyOptionCard>

        <PrivacyOptionCard
          name={radioGroupName}
          value="public"
          selected={state.isPublic}
          icon={<GlobeIcon size={16} />}
          title={privacyModal.viewOptions.publicTitle}
          description={privacyModal.viewOptions.publicDescription}
          onSelect={() => dispatch({ type: 'set_view_option', option: 'public' })}
        >
          <div className="flex items-start gap-2 rounded-xl bg-warning-soft px-3 py-2.5 text-xs leading-relaxed text-warning">
            <AlertIcon size={15} className="mt-0.5 flex-none" />
            <p className="m-0">{privacyModal.publicWarning}</p>
          </div>

          <SelectField
            id={publicBaseSelectId}
            label={privacyModal.publicBaseLabel}
            size="sm"
            value={state.viewMode}
            hint={privacyModal.publicBaseHint}
            onChange={(event) => {
              const val = event.target.value as MemoryViewMode
              dispatch({ type: 'set_public_base_view_mode', viewMode: val })
            }}
          >
            <option value="only_me" disabled={contactsLocked}>
              {privacyModal.modeLabels.only_me}
            </option>
            <option value="inherit" disabled={contactsLocked}>
              {privacyModal.modeLabels.inherit}
            </option>
            <option value="contacts">{privacyModal.modeLabels.contacts}</option>
            <option value="selected" disabled={contactsLocked}>
              {privacyModal.modeLabels.selected}
            </option>
          </SelectField>

          {state.viewMode === 'selected' ? selectedViewersBlock : null}
        </PrivacyOptionCard>
      </div>
    </section>
  )
}
