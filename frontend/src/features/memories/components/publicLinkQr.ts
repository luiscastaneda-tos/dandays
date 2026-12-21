import QRCode from 'qrcode'

export function toPublicLinkQrFilename(memoryTitle: string): string {
  const normalized = memoryTitle
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  const slug = normalized === '' ? 'recuerdo' : normalized
  return `dandays-${slug}-qr.png`
}

export function formatPublicLinkDisplayUrl(url: string): string {
  return url.replace(/^https?:\/\//, '')
}

function wrapCanvasLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) {
    return []
  }
  const lines: string[] = []
  let current = words[0] ?? ''
  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i] ?? ''}`
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate
    } else {
      lines.push(current)
      current = words[i] ?? ''
      if (lines.length === maxLines - 1) {
        const remaining = [current, ...words.slice(i + 1)].join(' ')
        let truncated = remaining
        while (truncated.length > 1 && ctx.measureText(`${truncated}…`).width > maxWidth) {
          truncated = truncated.slice(0, -1).trimEnd()
        }
        lines.push(truncated === remaining ? remaining : `${truncated}…`)
        return lines
      }
    }
  }
  lines.push(current)
  return lines
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new window.Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('QR image load failed'))
    image.src = src
  })
}

export async function downloadPublicLinkQrImage(input: {
  url: string
  memoryTitle: string
}): Promise<boolean> {
  const qrDataUrl = await QRCode.toDataURL(input.url, {
    width: 560,
    margin: 2,
    color: { dark: '#2c2233', light: '#ffffff' },
  })
  const canvas = document.createElement('canvas')
  canvas.width = 720
  canvas.height = 840
  const ctx = canvas.getContext('2d')
  if (ctx === null) {
    return false
  }

  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  const qrImage = await loadImage(qrDataUrl)
  ctx.drawImage(qrImage, 80, 64, 560, 560)

  ctx.fillStyle = '#2c2233'
  ctx.font = '600 32px Georgia, serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'top'

  const lines = wrapCanvasLines(ctx, input.memoryTitle, 600, 2)
  lines.forEach((line, index) => {
    ctx.fillText(line, canvas.width / 2, 656 + index * 42)
  })

  ctx.fillStyle = '#6f6277'
  ctx.font = '500 20px sans-serif'
  ctx.fillText('dandays.app', canvas.width / 2, 772)

  const dataUrl = canvas.toDataURL('image/png')
  const anchor = document.createElement('a')
  anchor.href = dataUrl
  anchor.download = toPublicLinkQrFilename(input.memoryTitle)
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  return true
}
