import { createContext, useCallback, useContext, useEffect, useState } from 'react'

export const COLLAPSED_WIDTH = 64
export const MIN_RAIL_WIDTH = 200
export const MAX_RAIL_WIDTH = 400
export const DEFAULT_RAIL_WIDTH = 256

const WIDTH_KEY = 'rail-width'

export interface RailState {
  collapsed: boolean
  toggle: () => void
  /** Rendered width: collapsed is fixed, expanded is the saved width. */
  width: number
  setWidth: (width: number) => void
}

/** Components used outside the provider simply render the expanded rail. */
const RailContext = createContext<RailState>({
  collapsed: false,
  toggle: () => {},
  width: DEFAULT_RAIL_WIDTH,
  setWidth: () => {},
})

export function RailProvider({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false)
  const [expandedWidth, setExpandedWidth] = useState(DEFAULT_RAIL_WIDTH)

  useEffect(() => {
    setCollapsed(localStorage.getItem('rail-collapsed') === '1')
    const saved = Number(localStorage.getItem(WIDTH_KEY))
    if (Number.isFinite(saved) && saved >= MIN_RAIL_WIDTH && saved <= MAX_RAIL_WIDTH) {
      setExpandedWidth(Math.round(saved))
    }
  }, [])

  const toggle = useCallback(() => {
    const next = !collapsed
    setCollapsed(next)
    localStorage.setItem('rail-collapsed', next ? '1' : '0')
  }, [collapsed])

  const setWidth = useCallback((next: number) => {
    const clamped = Math.min(MAX_RAIL_WIDTH, Math.max(MIN_RAIL_WIDTH, Math.round(next)))
    setExpandedWidth(clamped)
    localStorage.setItem(WIDTH_KEY, String(clamped))
  }, [])

  return (
    <RailContext.Provider value={{ collapsed, toggle, width: collapsed ? COLLAPSED_WIDTH : expandedWidth, setWidth }}>
      {children}
    </RailContext.Provider>
  )
}

export function useRail(): RailState {
  return useContext(RailContext)
}
