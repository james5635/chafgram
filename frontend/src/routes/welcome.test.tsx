import { MockedProvider } from '@apollo/client/testing/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'

const { navigate } = vi.hoisted(() => ({ navigate: vi.fn() }))

// TanStack Router's Link/useLocation need router context. Mock them as plain
// anchors + a fixed location so screens can be rendered in isolation.
vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>()
  return {
    ...actual,
    createFileRoute: (_path: string) => (config: unknown) => config,
    useLocation: () => ({ pathname: '/' }),
    useParams: () => ({ username: 'rojame' }),
    useNavigate: () => navigate,
    Link: ({
      to,
      params,
      children,
      activeProps: _activeProps,
      ...rest
    }: {
      to: string
      params?: Record<string, string>
      children: ReactNode
      activeProps?: unknown
      [key: string]: unknown
    }) => {
      let href = String(to)
      for (const [key, value] of Object.entries(params ?? {})) {
        href = href.replace(`$${key}`, String(value)).replace(`:${key}`, String(value))
      }
      return <a href={href} {...rest}>{children}</a>
    },
  }
})

import { Welcome } from './welcome'

function renderScreen(ui: ReactNode) {
  return render(<MockedProvider mocks={[]}>{ui}</MockedProvider>)
}

beforeEach(() => {
  navigate.mockClear()
})

describe('Welcome screen', () => {
  it('sends Get Started to registration and Sign In to login', () => {
    renderScreen(<Welcome />)

    for (const link of screen.getAllByRole('link', { name: /Get Started/ })) {
      expect(link).toHaveAttribute('href', '/register')
    }
    for (const link of screen.getAllByRole('link', { name: 'Sign In' })) {
      expect(link).toHaveAttribute('href', '/login')
    }
  })

  it('renders the marketing hero and CTAs', () => {
    renderScreen(<Welcome />)

    expect(screen.getByRole('heading', { name: /Connect\. Share\./ })).toBeInTheDocument()
    expect(screen.getByText(/The private social network for your company/)).toBeInTheDocument()
    expect(screen.getByText(/Learn More/)).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: /Get Started/ }).length).toBeGreaterThan(0)
  })

  it('renders the public nav', () => {
    renderScreen(<Welcome />)
    for (const label of ['Home', 'Explore', 'About']) {
      expect(screen.getAllByText(label).length).toBeGreaterThan(0)
    }
  })

  it('states the self-hosted privacy promise', () => {
    renderScreen(<Welcome />)

    expect(screen.getByRole('heading', { name: 'Nothing leaves your building.' })).toBeInTheDocument()
    expect(screen.getByText(/open source and self-hosted/)).toBeInTheDocument()
  })

  it('shows a real fragment of the product in the hero', () => {
    renderScreen(<Welcome />)

    expect(screen.getByText('Acme HQ')).toBeInTheDocument()
    expect(screen.getByText('Private workspace')).toBeInTheDocument()
    expect(screen.getByText('Sprint review moved to 3pm. Slides are in the team drive.')).toBeInTheDocument()
    expect(screen.getByText('The new plants survived the move.')).toBeInTheDocument()
  })

  it('names the four surfaces', () => {
    renderScreen(<Welcome />)

    expect(screen.getByText('Feed. Stories. Watch. Messages.')).toBeInTheDocument()
  })
})
