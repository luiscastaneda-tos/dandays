import { describe, expect, it } from 'vitest'
import { readFolderNotEmptyDetails, readPlanLimitDetails } from '@/features/memories/action-helpers'

describe('memories action helpers error detail parsers', () => {
  it('parses FOLDER_NOT_EMPTY details using backend folderCount and memoryCount keys', () => {
    const parsed = readFolderNotEmptyDetails({
      error: {
        code: 'FOLDER_NOT_EMPTY',
        details: { folderCount: 2, memoryCount: 5 },
      },
    })
    expect(parsed).toEqual({ childFolderCount: 2, memoryCount: 5 })
    expect(readFolderNotEmptyDetails({ error: { details: { childFolderCount: 2 } } })).toBeNull()
  })

  it('parses PLAN_LIMIT_REACHED details using backend limit, used and max keys', () => {
    const parsed = readPlanLimitDetails({
      error: {
        code: 'PLAN_LIMIT_REACHED',
        details: { limit: 'storage_bytes', used: 900_000_000, max: 1_073_741_824 },
      },
    })
    expect(parsed).toEqual({ usedBytes: 900_000_000, limitBytes: 1_073_741_824 })
    expect(
      readPlanLimitDetails({ error: { details: { usedBytes: 10, limitBytes: 20 } } }),
    ).toBeNull()
  })
})
