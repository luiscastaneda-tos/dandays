import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Avatar } from '@/components/atoms/Avatar'

describe('Avatar', () => {
  it('renders initials when src is null', () => {
    render(<Avatar src={null} alt="Ana Ruiz" initials="AR" />)

    expect(screen.getByText('AR')).toBeInTheDocument()
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })

  it('renders the image when src is provided and falls back to initials if loading fails', () => {
    render(<Avatar src="https://storage.test/expired.webp" alt="Ana Ruiz" initials="AR" />)

    const image = screen.getByRole('img', { name: 'Ana Ruiz' })
    expect(image).toHaveAttribute('src', 'https://storage.test/expired.webp')

    fireEvent.error(image)

    expect(screen.queryByRole('img')).not.toBeInTheDocument()
    expect(screen.getByText('AR')).toBeInTheDocument()
  })

  it('retries rendering the image when src changes to a fresh URL after an error', () => {
    const { rerender } = render(
      <Avatar src="https://storage.test/expired.webp" alt="Ana Ruiz" initials="AR" />,
    )

    fireEvent.error(screen.getByRole('img', { name: 'Ana Ruiz' }))
    expect(screen.getByText('AR')).toBeInTheDocument()

    rerender(<Avatar src="https://storage.test/fresh.webp" alt="Ana Ruiz" initials="AR" />)

    expect(screen.getByRole('img', { name: 'Ana Ruiz' })).toHaveAttribute(
      'src',
      'https://storage.test/fresh.webp',
    )
  })
})
