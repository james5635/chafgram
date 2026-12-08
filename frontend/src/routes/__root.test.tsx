import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { ReactNode } from 'react'
import { AppProviders, BootGate, THEME_INIT_SCRIPT } from './__root'
import { Toaster } from '../components/ui/toast'
import { useRail } from '../hooks/useRail'

describe('pre-paint script', () => {
  it('sets the document language from the stored preference', () => {
    expect(THEME_INIT_SCRIPT).toContain("getItem('language')")
    expect(THEME_INIT_SCRIPT).toContain("setAttribute('lang'")
  })
})

describe('Toaster', () => {
  it('mounts the toast viewport', () => {
    render(<Toaster />)

    expect(document.body.querySelector('[data-slot="toast-viewport"]')).not.toBeNull()
  })
})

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

  it('offsets the boot skeleton for the rail on protected routes', () => {
    const { container } = render(
      <BootGate isPublic={false} booted={false} pathname="/notifications">
        <p>route content</p>
      </BootGate>,
    )

    expect(container.querySelector('[data-testid="skeleton-list"] .pl-64')).not.toBeNull()
  })

  it('keeps the home boot skeleton rail-less so signed-out visitors see no shell', () => {
    const { container } = render(
      <BootGate isPublic={false} booted={false} pathname="/">
        <p>route content</p>
      </BootGate>,
    )

    expect(container.querySelector('[data-testid="skeleton-feed"] .pl-64')).toBeNull()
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

function RailProbe() {
  const { collapsed, toggle } = useRail()
  return (
    <>
      <span data-testid="collapsed">{String(collapsed)}</span>
      <button type="button" onClick={toggle}>Probe toggle</button>
    </>
  )
}

describe('AppProviders', () => {
  it('provides rail state to the app tree', () => {
    const children: ReactNode = <RailProbe />
    render(<AppProviders>{children}</AppProviders>)

    expect(screen.getByTestId('collapsed')).toHaveTextContent('false')

    fireEvent.click(screen.getByRole('button', { name: 'Probe toggle' }))

    expect(screen.getByTestId('collapsed')).toHaveTextContent('true')
  })
})
