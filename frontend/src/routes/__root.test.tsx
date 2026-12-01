import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { BootGate } from './__root'

describe('BootGate', () => {
  it('shows the boot skeleton while a protected route is loading', () => {
    const { container } = render(
      <BootGate isPublic={false} booted={false} pathname="/">
        <p>route content</p>
      </BootGate>,
    )

    expect(container.querySelector('[data-testid="skeleton-feed"]')).not.toBeNull()
    expect(screen.queryByText('route content')).not.toBeInTheDocument()
  })

  it('renders public routes immediately', () => {
    render(
      <BootGate isPublic booted={false} pathname="/welcome">
        <p>route content</p>
      </BootGate>,
    )

    expect(screen.getByText('route content')).toBeInTheDocument()
  })

  it('renders children once booted', () => {
    render(
      <BootGate isPublic={false} booted pathname="/">
        <p>route content</p>
      </BootGate>,
    )

    expect(screen.getByText('route content')).toBeInTheDocument()
  })
})
