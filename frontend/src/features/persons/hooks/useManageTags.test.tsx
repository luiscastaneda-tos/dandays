import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { failure, success } from '@/lib/action-result'
import { appCopy } from '@/lib/app-copy'
import { personsCopy } from '@/features/persons/copy'
import { ToastProvider } from '@/providers/ToastProvider'

const { createTagActionMock, renameTagActionMock, deleteTagActionMock } = vi.hoisted(() => ({
  createTagActionMock: vi.fn(),
  renameTagActionMock: vi.fn(),
  deleteTagActionMock: vi.fn(),
}))

vi.mock('@/features/persons/tag-actions', () => ({
  createTagAction: createTagActionMock,
  renameTagAction: renameTagActionMock,
  deleteTagAction: deleteTagActionMock,
}))

import { useManageTags } from '@/features/persons/hooks/useManageTags'

function wrapper({ children }: { children: ReactNode }) {
  return (
    <ToastProvider dismissLabel={appCopy.toastDismiss} regionLabel={appCopy.toastRegion}>
      {children}
    </ToastProvider>
  )
}

beforeEach(() => {
  createTagActionMock.mockReset()
  renameTagActionMock.mockReset()
  deleteTagActionMock.mockReset()
})

describe('useManageTags', () => {
  it('handles create validation errors, success reset, and recovers from network errors', async () => {
    const onMutated = vi.fn()
    const { result } = renderHook(() => useManageTags(onMutated), { wrapper })

    createTagActionMock.mockResolvedValueOnce(
      failure(appCopy.validation.checkFields, {
        name: [personsCopy.validation.tagAlreadyExists],
      }),
    )
    act(() => {
      result.current.setCreateName('familia')
    })
    await act(async () => {
      await result.current.submitCreate()
    })
    expect(result.current.state.createError).toBe(personsCopy.validation.tagAlreadyExists)
    expect(result.current.isBusy).toBe(false)

    createTagActionMock.mockRejectedValueOnce(new Error('network down'))
    await act(async () => {
      await result.current.submitCreate()
    })
    expect(result.current.isBusy).toBe(false)

    createTagActionMock.mockResolvedValueOnce(
      success({ id: 'tag-1', name: 'prepa', personCount: 0 }),
    )
    act(() => {
      result.current.setCreateName('prepa')
    })
    await act(async () => {
      await result.current.submitCreate()
    })
    expect(result.current.state.createName).toBe('')
    expect(onMutated).toHaveBeenCalledTimes(1)
  })

  it('handles rename and delete mutations notifying the deleted tag id', async () => {
    const onMutated = vi.fn()
    const { result } = renderHook(() => useManageTags(onMutated), { wrapper })
    const tag = { id: 'tag-1', name: 'familia', personCount: 2 }

    renameTagActionMock.mockResolvedValueOnce(success({ ...tag, name: 'casa' }))
    act(() => {
      result.current.startEdit(tag)
      result.current.setEditName('casa')
    })
    await act(async () => {
      await result.current.submitRename()
    })
    expect(result.current.state.editing).toBeNull()
    expect(onMutated).toHaveBeenCalledWith()

    deleteTagActionMock.mockResolvedValueOnce(success(null))
    act(() => {
      result.current.requestDelete(tag)
    })
    await act(async () => {
      await result.current.confirmDelete()
    })
    expect(result.current.state.deleting).toBeNull()
    expect(onMutated).toHaveBeenCalledWith('tag-1')
  })
})
