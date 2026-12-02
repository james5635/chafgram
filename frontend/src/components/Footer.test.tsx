import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import Footer from './Footer'

describe('Footer', () => {
  it('shows only the Chafgram brand, without the copyright line or tagline', () => {
    render(<Footer />)

    expect(screen.getByText('Chafgram')).toBeInTheDocument()
    expect(screen.queryByText(/All rights reserved/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Private social for your company/)).not.toBeInTheDocument()
  })
})
