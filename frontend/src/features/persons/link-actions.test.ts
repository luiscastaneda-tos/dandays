import { beforeEach, describe, expect, it, vi } from 'vitest'
import { appCopy } from '@/lib/app-copy'
import { personsCopy } from '@/features/persons/copy'
import { mockRedirect } from '@/test/next-redirect'

const { apiMock, createApiClientMock, revalidatePathMock } = vi.hoisted(() => {
  const api = {
    GET: vi.fn(),
    POST: vi.fn(),
    DELETE: vi.fn(),
  }
  return {
    apiMock: api,
    createApiClientMock: vi.fn(),
    revalidatePathMock: vi.fn(),
  }
})

vi.mock('next/navigation', () => ({
  redirect: mockRedirect,
}))

vi.mock('next/cache', () => ({
  revalidatePath: revalidatePathMock,
}))

vi.mock('@/lib/api/client', () => ({
  createApiClient: createApiClientMock,
}))

import { sendEmailInvitationAction } from '@/features/persons/link-actions'

beforeEach(() => {
  apiMock.GET.mockReset()
  apiMock.POST.mockReset()
  apiMock.DELETE.mockReset()
  revalidatePathMock.mockReset()
  createApiClientMock.mockReset()
  createApiClientMock.mockResolvedValue({ status: 'authenticated', api: apiMock })
})

describe('sendEmailInvitationAction', () => {
  it('validates email before calling the API', async () => {
    const result = await sendEmailInvitationAction('not-an-email')

    expect(result).toEqual({
      ok: false,
      error: {
        message: appCopy.validation.checkFields,
        fieldErrors: { email: [personsCopy.linkErrors.emailInvalid] },
      },
    })
    expect(createApiClientMock).not.toHaveBeenCalled()
  })

  it('sends email without personId when omitted', async () => {
    apiMock.POST.mockResolvedValueOnce({
      data: { sent: true },
      error: undefined,
      response: { status: 201 },
    })

    const result = await sendEmailInvitationAction('  Ana@Correo.com ')

    expect(result).toEqual({ ok: true, data: 'ana@correo.com' })
    expect(apiMock.POST).toHaveBeenCalledWith('/api/v1/email-invitations', {
      body: { email: 'ana@correo.com' },
    })
  })

  it('includes personId in JSON body when provided', async () => {
    apiMock.POST.mockResolvedValueOnce({
      data: { sent: true },
      error: undefined,
      response: { status: 201 },
    })

    const personId = '11111111-1111-4111-8111-111111111111'
    const result = await sendEmailInvitationAction('Ana@Correo.com', personId)

    expect(result).toEqual({ ok: true, data: 'ana@correo.com' })
    expect(apiMock.POST).toHaveBeenCalledWith('/api/v1/email-invitations', {
      body: { email: 'ana@correo.com', personId },
    })
  })
})
