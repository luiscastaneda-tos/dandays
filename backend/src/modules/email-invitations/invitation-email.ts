export interface InvitationEmailContent {
  readonly subject: string
  readonly html: string
  readonly text: string
}

const COLORS = {
  page: '#F5F4F6',
  card: '#FFFFFF',
  border: '#E9E6EC',
  ink: '#2B2230',
  muted: '#6E6573',
  brand: '#6B3E84',
  lilac: '#EFE5F5',
} as const

const SANS = "'DM Sans',-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"
const SERIF = "'Newsreader',Georgia,'Times New Roman',serif"

const FEATURES = [
  'Organiza fotos, videos y audios en ramas: Familia, Viajes, Futbol…',
  'Tú decides quién ve cada rama o cada recuerdo.',
  'Tu familia puede sumar sus propias fotos a un mismo recuerdo.',
] as const

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

export function initialsOf(displayName: string): string {
  const letters = displayName
    .trim()
    .split(/\s+/)
    .filter((word) => word.length > 0)
    .slice(0, 2)
    .map((word) => Array.from(word)[0] ?? '')
    .join('')
  return letters.toLocaleUpperCase('es') || 'D'
}

function featureRow(text: string): string {
  return [
    '<tr>',
    `<td valign="top" style="padding:0 12px 12px 0;width:22px"><div style="width:22px;height:22px;border-radius:11px;background:${COLORS.lilac};color:${COLORS.brand};font:700 13px/22px ${SANS};text-align:center">&#10003;</div></td>`,
    `<td style="padding:0 0 12px;font:15px/22px ${SANS};color:${COLORS.ink}">${escapeHtml(text)}</td>`,
    '</tr>',
  ].join('')
}

export function buildInvitationEmail(
  senderDisplayName: string,
  signupUrl: string,
  logoUrl: string,
): InvitationEmailContent {
  const sender = escapeHtml(senderDisplayName)
  const url = escapeHtml(signupUrl)
  const logo = escapeHtml(logoUrl)
  const initials = escapeHtml(initialsOf(senderDisplayName))
  const preheader = 'Guarda y comparte tus recuerdos con tu familia y amigos.'

  const subject = `${senderDisplayName} te invita a Dandays`

  const text = [
    `${senderDisplayName} te invita a Dandays.`,
    '',
    'Dandays es un lugar para guardar los recuerdos que importan y compartirlos solo con quien tú quieras.',
    '',
    ...FEATURES.map((feature) => `- ${feature}`),
    '',
    `Crea tu cuenta gratis: ${signupUrl}`,
    '',
    `Recibiste este correo porque ${senderDisplayName} te invitó con esta dirección. Si no lo conoces, puedes ignorarlo: no guardamos tu correo.`,
  ].join('\n')

  const html = [
    '<!doctype html>',
    '<html lang="es">',
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width,initial-scale=1">',
    '<meta name="color-scheme" content="light">',
    '<meta name="supported-color-schemes" content="light">',
    `<title>${sender} te invita a Dandays</title>`,
    '</head>',
    `<body style="margin:0;padding:0;background:${COLORS.page}">`,
    `<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${COLORS.page}">${preheader}</div>`,
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${COLORS.page}">`,
    '<tr><td align="center" style="padding:32px 16px">',
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px">',
    `<tr><td align="center" style="padding:0 0 24px"><img src="${logo}" alt="Dandays" height="36" style="display:block;height:36px;width:auto;border:0;font:700 22px ${SANS};color:${COLORS.brand}"></td></tr>`,
    `<tr><td style="background:${COLORS.card};border:1px solid ${COLORS.border};border-radius:24px;padding:36px 32px">`,
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">',
    `<tr><td style="padding:0 0 20px"><div style="width:56px;height:56px;border-radius:28px;background:${COLORS.lilac};color:${COLORS.brand};font:700 20px/56px ${SANS};text-align:center">${initials}</div></td></tr>`,
    `<tr><td style="padding:0 0 8px;font:700 12px/16px ${SANS};letter-spacing:1.5px;text-transform:uppercase;color:${COLORS.brand}">Tienes una invitación</td></tr>`,
    `<tr><td style="padding:0 0 16px;font:500 30px/36px ${SERIF};color:${COLORS.ink}">${sender} te invita a Dandays</td></tr>`,
    `<tr><td style="padding:0 0 24px;font:16px/25px ${SANS};color:${COLORS.muted}">Dandays es un lugar para guardar los recuerdos que importan y compartirlos solo con quien tú quieras.</td></tr>`,
    `<tr><td style="padding:0 0 16px"><table role="presentation" cellpadding="0" cellspacing="0" border="0">${FEATURES.map(featureRow).join('')}</table></td></tr>`,
    '<tr><td style="padding:8px 0 12px">',
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" bgcolor="${COLORS.brand}" style="border-radius:999px">`,
    `<a href="${url}" style="display:inline-block;padding:15px 30px;border-radius:999px;font:700 16px/20px ${SANS};color:#FFFFFF;text-decoration:none">Crear mi cuenta</a>`,
    '</td></tr></table>',
    '</td></tr>',
    `<tr><td style="font:13px/20px ${SANS};color:${COLORS.muted}">Es gratis y toma menos de un minuto.</td></tr>`,
    '</table>',
    '</td></tr>',
    `<tr><td style="padding:24px 8px 0;font:13px/20px ${SANS};color:${COLORS.muted};text-align:center">¿El botón no funciona? Copia este enlace en tu navegador:<br><a href="${url}" style="color:${COLORS.brand};word-break:break-all">${url}</a></td></tr>`,
    `<tr><td style="padding:20px 8px 0;font:12px/18px ${SANS};color:${COLORS.muted};text-align:center">Recibiste este correo porque ${sender} te invitó con esta dirección. Si no lo conoces, puedes ignorarlo: no guardamos tu correo.</td></tr>`,
    '</table>',
    '</td></tr>',
    '</table>',
    '</body>',
    '</html>',
  ].join('')

  return { subject, html, text }
}
