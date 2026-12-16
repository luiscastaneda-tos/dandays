import { describe, expect, it } from 'vitest'
import { describeDevice } from '@/features/account/device-label'

describe('describeDevice', () => {
  it('identifies common desktop and mobile browsers cleanly', () => {
    expect(
      describeDevice(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36',
      ),
    ).toBe('Chrome en Windows')

    expect(
      describeDevice(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36 Edg/134.0.0.0',
      ),
    ).toBe('Edge en Windows')

    expect(
      describeDevice(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_3 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.3 Mobile/15E148 Safari/604.1',
      ),
    ).toBe('Safari en iPhone')

    expect(
      describeDevice(
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:136.0) Gecko/20100101 Firefox/136.0',
      ),
    ).toBe('Firefox en macOS')

    expect(
      describeDevice(
        'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Mobile Safari/537.36',
      ),
    ).toBe('Chrome en Android')
  })

  it('falls back to a neutral label when user agent is missing or unknown', () => {
    expect(describeDevice(null)).toBe('Este navegador')
    expect(describeDevice('')).toBe('Este navegador')
    expect(describeDevice('CustomBot/1.0')).toBe('Este navegador')
  })
})
