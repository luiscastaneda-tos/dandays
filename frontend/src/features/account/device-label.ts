const FALLBACK_LABEL = 'Este navegador'

function detectBrowser(ua: string): string | null {
  if (/Edg\//i.test(ua)) {
    return 'Edge'
  }
  if (/OPR\//i.test(ua) || /Opera/i.test(ua)) {
    return 'Opera'
  }
  if (/Firefox\//i.test(ua) || /FxiOS\//i.test(ua)) {
    return 'Firefox'
  }
  if (/CriOS\//i.test(ua) || /Chrome\//i.test(ua)) {
    return 'Chrome'
  }
  if (/Safari\//i.test(ua)) {
    return 'Safari'
  }
  return null
}

function detectPlatform(ua: string): string | null {
  if (/iPhone/i.test(ua)) {
    return 'iPhone'
  }
  if (/iPad/i.test(ua)) {
    return 'iPad'
  }
  if (/Android/i.test(ua)) {
    return 'Android'
  }
  if (/Windows/i.test(ua)) {
    return 'Windows'
  }
  if (/Mac OS X|Macintosh/i.test(ua)) {
    return 'macOS'
  }
  if (/Linux/i.test(ua)) {
    return 'Linux'
  }
  return null
}

export function describeDevice(userAgent: string | null | undefined): string {
  if (userAgent === null || userAgent === undefined || userAgent.trim() === '') {
    return FALLBACK_LABEL
  }
  const browser = detectBrowser(userAgent)
  const platform = detectPlatform(userAgent)
  if (browser !== null && platform !== null) {
    return `${browser} en ${platform}`
  }
  if (browser !== null) {
    return browser
  }
  if (platform !== null) {
    return platform
  }
  return FALLBACK_LABEL
}
