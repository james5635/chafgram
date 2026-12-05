import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { Avatar } from './avatar'
import { AvatarFallback } from './avatar'

describe('AvatarFallback', () => {
  it('renders one initial with a stable tint when given a name', () => {
    render(
      <Avatar aria-label="Dara Chan">
        <AvatarFallback name="Dara Chan" />
      </Avatar>,
    )

    const fallback = screen.getByText('D')
    expect(fallback).toBeInTheDocument()
    expect(fallback.style.backgroundColor).toMatch(/^var\(--avatar-tint-[1-6]\)$/)
    expect(fallback.style.color).toBe('var(--primary-foreground)')
  })

  it('keeps explicit children when no name is provided', () => {
    render(
      <Avatar aria-label="Fallback">
        <AvatarFallback>Custom</AvatarFallback>
      </Avatar>,
    )

    expect(screen.getByText('Custom')).toBeInTheDocument()
  })

  it('applies the requested size via a class', () => {
    render(
      <Avatar aria-label="Large" className="size-14">
        <AvatarFallback name="Large" />
      </Avatar>,
    )

    expect(screen.getByLabelText('Large')).toHaveClass('size-14')
  })
})
