import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { checkUsernameAvailabilityActionMock } = vi.hoisted(() => ({
  checkUsernameAvailabilityActionMock: vi.fn(),
}))

vi.mock('@/features/profile/actions', () => ({
  checkUsernameAvailabilityAction: checkUsernameAvailabilityActionMock,
}))

import { useUsernameAvailability } from '@/features/profile/hooks/useUsernameAvailability'

beforeEach(() => {
  vi.useFakeTimers()
  checkUsernameAvailabilityActionMock.mockReset()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('useUsernameAvailability', () => {
  it('returns empty, current, or invalid synchronously without calling the server', () => {
    const { result, rerender } = renderHook(
      ({ value, currentUsername }) => useUsernameAvailability(value, { currentUsername }),
      {
        initialProps: { value: '   ', currentUsername: 'ana.ruiz' },
      },
    )

    expect(result.current).toEqual({ status: 'empty', suggestions: [] })

    rerender({ value: 'Ana.Ruiz', currentUsername: 'ana.ruiz' })
    expect(result.current).toEqual({ status: 'current', suggestions: [] })

    rerender({ value: 'a.', currentUsername: 'ana.ruiz' })
    expect(result.current).toEqual({ status: 'invalid', suggestions: [] })

    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(checkUsernameAvailabilityActionMock).not.toHaveBeenCalled()
  })

  it('debounces valid usernames and transitions from checking to available or taken with suggestions', async () => {
    checkUsernameAvailabilityActionMock.mockResolvedValueOnce({ available: true, suggestions: [] })
    const { result, rerender } = renderHook(({ value }) => useUsernameAvailability(value), {
      initialProps: { value: 'Ana.Ruiz' },
    })

    expect(result.current).toEqual({ status: 'checking', suggestions: [] })
    expect(checkUsernameAvailabilityActionMock).not.toHaveBeenCalled()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(400)
    })

    expect(checkUsernameAvailabilityActionMock).toHaveBeenCalledWith('ana.ruiz')
    expect(result.current).toEqual({ status: 'available', suggestions: [] })

    checkUsernameAvailabilityActionMock.mockResolvedValueOnce({
      available: false,
      suggestions: ['ana.otra.m', 'ana.otra_'],
    })
    rerender({ value: 'ana.otra' })
    expect(result.current.status).toBe('checking')

    await act(async () => {
      await vi.advanceTimersByTimeAsync(400)
    })

    expect(result.current).toEqual({
      status: 'taken',
      suggestions: ['ana.otra.m', 'ana.otra_'],
    })
  })

  it('falls back to unknown when the check returns null or throws', async () => {
    checkUsernameAvailabilityActionMock.mockRejectedValueOnce(new Error('offline'))
    const { result, rerender } = renderHook(({ value }) => useUsernameAvailability(value), {
      initialProps: { value: 'ana.ruiz' },
    })

    await act(async () => {
      await vi.advanceTimersByTimeAsync(400)
    })
    expect(result.current).toEqual({ status: 'unknown', suggestions: [] })

    checkUsernameAvailabilityActionMock.mockResolvedValueOnce(null)
    rerender({ value: 'ana.dos' })

    await act(async () => {
      await vi.advanceTimersByTimeAsync(400)
    })
    expect(result.current).toEqual({ status: 'unknown', suggestions: [] })
  })
})
