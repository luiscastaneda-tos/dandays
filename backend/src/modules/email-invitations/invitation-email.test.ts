import { describe, expect, it } from 'vitest'
import { buildInvitationEmail, initialsOf } from './invitation-email'

const SIGNUP_URL = 'http://localhost:3000/crear-cuenta'
const LOGO_URL = 'http://localhost:3000/assets/dd-full-logo.png'

describe('buildInvitationEmail', () => {
  it('builds the subject, the signup button and the logo', () => {
    const email = buildInvitationEmail('Ana Ruiz', SIGNUP_URL, LOGO_URL)

    expect(email.subject).toBe('Ana Ruiz te invita a Dandays')
    expect(email.html).toContain(`href="${SIGNUP_URL}"`)
    expect(email.html).toContain(`src="${LOGO_URL}"`)
    expect(email.html).toContain('Crear mi cuenta')
    expect(email.html).toContain('>AR<')
  })

  it('includes the signup link and the privacy note in the plain text version', () => {
    const email = buildInvitationEmail('Ana Ruiz', SIGNUP_URL, LOGO_URL)

    expect(email.text).toContain(SIGNUP_URL)
    expect(email.text).toContain('no guardamos tu correo')
  })

  it('escapes the sender name in the html', () => {
    const email = buildInvitationEmail('<script>alert(1)</script>', SIGNUP_URL, LOGO_URL)

    expect(email.html).not.toContain('<script>')
    expect(email.html).toContain('&lt;script&gt;')
  })
})

describe('initialsOf', () => {
  it('takes the first letter of the first two words', () => {
    expect(initialsOf('ana ruiz lópez')).toBe('AR')
  })

  it('works with a single word and extra spaces', () => {
    expect(initialsOf('  Lupita ')).toBe('L')
  })

  it('falls back when the name is empty', () => {
    expect(initialsOf('   ')).toBe('D')
  })
})
