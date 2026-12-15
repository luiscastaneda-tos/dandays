import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { SelectField } from '@/components/molecules/SelectField'

describe('SelectField', () => {
  it('links label, options, and validation error via FormField', () => {
    render(
      <SelectField id="parent-folder" label="Dentro de" defaultValue="" error="Rama inválida.">
        <option value="">Raíz</option>
        <option value="f-1">Familia</option>
      </SelectField>,
    )

    const select = screen.getByLabelText('Dentro de')
    expect(select).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByText('Rama inválida.')).toBeInTheDocument()
  })
})
