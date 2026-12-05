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
    expect(fallback.style.backgroundColor).toMatch(/^rgb\(\d+, \d+, \d+\)$/)
    expect(fallback.style.color).toBe('var(--primary-foreground)')
  })

  it('takes the tint from the seed and the initial from the name', () => {
    const { rerender } = render(
      <Avatar aria-label="Renamed User">
        <AvatarFallback name="Renamed User" seed="noface" />
      </Avatar>,
    )

    const fallback = screen.getByText('R')
    const seededTint = fallback.style.backgroundColor
    expect(seededTint).toMatch(/^rgb/)

    rerender(
      <Avatar aria-label="Different Name">
        <AvatarFallback name="Different Name" seed="noface" />
      </Avatar>,
    )
    expect(screen.getByText('D').style.backgroundColor).toBe(seededTint)
    expect(screen.getByText('D').style.color).toBe('var(--primary-foreground)')

    rerender(
      <Avatar aria-label="Other User">
        <AvatarFallback name="Other User" seed="dara" />
      </Avatar>,
    )
    expect(screen.getByText('O').style.backgroundColor).not.toBe(seededTint)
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
