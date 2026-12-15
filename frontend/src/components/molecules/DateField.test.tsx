import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { DateField } from '@/components/molecules/DateField'

describe('DateField', () => {
  it('propagates ISO date strings through onValueChange and links error accessibility props', () => {
    const onValueChange = vi.fn()
    render(
      <DateField
        id="birthday"
        label="Cumpleaños"
        value="2025-12-14"
        error="Usa una fecha válida."
        onValueChange={onValueChange}
      />,
    )

    const input = screen.getByLabelText('Cumpleaños')
    expect(input).toHaveValue('2025-12-14')
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByText('Usa una fecha válida.')).toBeInTheDocument()

    fireEvent.change(input, { target: { value: '2026-01-05' } })
    expect(onValueChange).toHaveBeenCalledWith('2026-01-05')
  })
})
