import { describe, expect, it, vi } from 'vitest'
import { AppError } from '../shared/errors/app-error'
import { ResendEmailSender } from './resend-email-sender'

describe('ResendEmailSender', () => {
  it('posts the email payload to Resend with bearer authentication', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(JSON.stringify({ id: 'email_123' }), { status: 200 }))
    const sender = new ResendEmailSender(
      're_test_key',
      'Dandays <onboarding@resend.dev>',
      fetchMock,
    )

    await sender.send({
      to: 'ana@correo.com',
      subject: 'Ana Ruiz te invita a Dandays',
      html: '<p>Hola</p>',
      text: 'Hola',
    })

    expect(fetchMock).toHaveBeenCalledWith('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer re_test_key',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: 'Dandays <onboarding@resend.dev>',
        to: ['ana@correo.com'],
        subject: 'Ana Ruiz te invita a Dandays',
        html: '<p>Hola</p>',
        text: 'Hola',
      }),
    })
  })

  it('throws EMAIL_DELIVERY_FAILED when Resend returns a non-2xx response', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response('{"message":"validation_error"}', { status: 422 }))
    const sender = new ResendEmailSender(
      're_test_key',
      'Dandays <onboarding@resend.dev>',
      fetchMock,
    )

    await expect(
      sender.send({
        to: 'ana@correo.com',
        subject: 'Hola',
        html: '<p>Hola</p>',
        text: 'Hola',
      }),
    ).rejects.toMatchObject({
      code: 'EMAIL_DELIVERY_FAILED',
      status: 502,
    })
  })

  it('throws EMAIL_DELIVERY_FAILED when fetch rejects', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockRejectedValue(new Error('network down'))
    const sender = new ResendEmailSender(
      're_test_key',
      'Dandays <onboarding@resend.dev>',
      fetchMock,
    )

    const error: unknown = await sender
      .send({ to: 'ana@correo.com', subject: 'Hola', html: '<p>Hola</p>', text: 'Hola' })
      .catch((reason: unknown) => reason)

    expect(error).toBeInstanceOf(AppError)
    expect((error as AppError).code).toBe('EMAIL_DELIVERY_FAILED')
  })
})
