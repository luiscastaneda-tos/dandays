import { describe, expect, it } from 'vitest'
import { formatStorageBytes } from '@/lib/format-bytes'

describe('formatStorageBytes', () => {
  it('formats zero, KB, MB, and GB cleanly', () => {
    expect(formatStorageBytes(0)).toBe('0 MB')
    expect(formatStorageBytes(4096)).toBe('4 KB')
    expect(formatStorageBytes(5 * 1024 * 1024)).toBe('5 MB')
    expect(formatStorageBytes(214748365)).toBe('204.8 MB')
    expect(formatStorageBytes(1073741824)).toBe('1 GB')
  })
})
