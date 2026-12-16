import { describe, expect, it } from 'vitest'
import { formatMoney } from '@/lib/format-money'

describe('formatMoney', () => {
  it('formats whole pesos without decimals and keeps cents when present', () => {
    expect(formatMoney(0, 'mxn')).toBe('$0')
    expect(formatMoney(99000, 'mxn')).toBe('$990')
    expect(formatMoney(138000, 'mxn')).toBe('$1,380')
    expect(formatMoney(4950, 'mxn')).toBe('$49.50')
  })
})
