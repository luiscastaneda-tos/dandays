import { describe, expect, it } from 'vitest'
import { formatStorageBytes, formatStorageGb } from '@/lib/format-bytes'

const ONE_GIGABYTE = 1024 * 1024 * 1024

describe('formatStorageBytes', () => {
  it('formats zero, KB, MB, and GB cleanly', () => {
    expect(formatStorageBytes(0)).toBe('0 MB')
    expect(formatStorageBytes(4096)).toBe('4 KB')
    expect(formatStorageBytes(5 * 1024 * 1024)).toBe('5 MB')
    expect(formatStorageBytes(214748365)).toBe('204.8 MB')
    expect(formatStorageBytes(ONE_GIGABYTE)).toBe('1 GB')
  })
})

describe('formatStorageGb', () => {
  it('formats zero, sub-GB with 2 decimals, integer GB, and fractional GB with comma', () => {
    expect(formatStorageGb(0)).toBe('0 GB')
    expect(formatStorageGb(Math.round(0.35 * ONE_GIGABYTE))).toBe('0,35 GB')
    expect(formatStorageGb(ONE_GIGABYTE)).toBe('1 GB')
    expect(formatStorageGb(100 * ONE_GIGABYTE)).toBe('100 GB')
    expect(formatStorageGb(Math.round(14.2 * ONE_GIGABYTE))).toBe('14,2 GB')
  })
})
