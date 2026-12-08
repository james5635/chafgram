import { beforeEach, describe, expect, it } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MAX_RAIL_WIDTH, MIN_RAIL_WIDTH, RailProvider, useRail } from './useRail'

function wrapper({ children }: { children: ReactNode }) {
  return <RailProvider>{children}</RailProvider>
}

beforeEach(() => {
  localStorage.removeItem('rail-collapsed')
  localStorage.removeItem('rail-width')
})

describe('useRail', () => {
  it('defaults to expanded', () => {
    const { result } = renderHook(() => useRail(), { wrapper })

    expect(result.current.collapsed).toBe(false)
  })

  it('toggles the rail and persists the collapsed state', () => {
    const { result } = renderHook(() => useRail(), { wrapper })

    act(() => result.current.toggle())

    expect(result.current.collapsed).toBe(true)
    expect(localStorage.getItem('rail-collapsed')).toBe('1')
  })

  it('resizes within bounds and persists the width', () => {
    const { result } = renderHook(() => useRail(), { wrapper })

    act(() => result.current.setWidth(320))
    expect(result.current.width).toBe(320)
    expect(localStorage.getItem('rail-width')).toBe('320')

    act(() => result.current.setWidth(10))
    expect(result.current.width).toBe(MIN_RAIL_WIDTH)

    act(() => result.current.setWidth(9999))
    expect(result.current.width).toBe(MAX_RAIL_WIDTH)
  })

  it('restores a saved width and keeps the collapsed width fixed', () => {
    localStorage.setItem('rail-width', '300')
    const { result } = renderHook(() => useRail(), { wrapper })

    expect(result.current.width).toBe(300)

    act(() => result.current.toggle())
    expect(result.current.width).toBe(64)
  })

  it('restores a saved collapsed state and persists expansion', () => {
    localStorage.setItem('rail-collapsed', '1')
    const { result } = renderHook(() => useRail(), { wrapper })

    expect(result.current.collapsed).toBe(true)

    act(() => result.current.toggle())

    expect(result.current.collapsed).toBe(false)
    expect(localStorage.getItem('rail-collapsed')).toBe('0')
  })
})
