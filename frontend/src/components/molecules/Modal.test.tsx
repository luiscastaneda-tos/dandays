import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Modal } from '@/components/molecules/Modal'

describe('Modal', () => {
  it('closes only the topmost modal when pressing Escape with stacked modals', () => {
    const closeParent = vi.fn()
    const closeChild = vi.fn()

    render(
      <>
        <Modal open title="Padre" closeLabel="Cerrar padre" onClose={closeParent}>
          <p>Contenido padre</p>
        </Modal>
        <Modal open title="Hijo" closeLabel="Cerrar hijo" onClose={closeChild}>
          <p>Contenido hijo</p>
        </Modal>
      </>,
    )

    fireEvent.keyDown(window, { key: 'Escape' })

    expect(closeChild).toHaveBeenCalledTimes(1)
    expect(closeParent).not.toHaveBeenCalled()
  })

  it('prevents closing via Escape or close button while busy', () => {
    const onClose = vi.fn()

    render(
      <Modal open title="Guardando" closeLabel="Cerrar" onClose={onClose} busy>
        <p>Trabajando</p>
      </Modal>,
    )

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.getByRole('button', { name: 'Cerrar' })).toBeDisabled()
    expect(onClose).not.toHaveBeenCalled()
  })
})
