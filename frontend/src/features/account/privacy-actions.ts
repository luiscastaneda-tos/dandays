'use server'

import { revalidatePath } from 'next/cache'
import { accountCopy } from '@/features/account/copy'
import type { PrivacySettings, PrivacyUpdateBody } from '@/features/account/types'
import { failure, success, type ActionResult } from '@/lib/action-result'
import { redirectOnAuthError, requireAuthenticatedApi } from '@/lib/api/auth-guard'
import { attempt } from '@/lib/attempt'
import { routes } from '@/lib/routes'

export async function updatePrivacyAction(
  body: PrivacyUpdateBody,
): Promise<ActionResult<PrivacySettings>> {
  const api = await requireAuthenticatedApi()

  const response = await attempt(() =>
    api.PATCH('/api/v1/me/privacy', {
      body,
    }),
  )
  if (response === null) {
    return failure(accountCopy.privacy.saveError)
  }
  if (response.data === undefined) {
    redirectOnAuthError(response.response.status, response.error)
    return failure(accountCopy.privacy.saveError)
  }

  revalidatePath(routes.accountPrivacy)
  revalidatePath(routes.persons)
  return success(response.data)
}
