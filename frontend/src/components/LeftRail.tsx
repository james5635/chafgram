import { useEffect, useRef } from 'react'
import { Link, useLocation } from '@tanstack/react-router'
import { useQuery } from '@apollo/client/react'
import { Home, Search, Compass, Clapperboard, MessageSquare, Bell, User, PanelLeft, PanelLeftOpen } from 'lucide-react'
import { MeDocument } from '@/generated/graphql'
import { Button } from '@/components/ui/button'
import AccountMenu from './AccountMenu'
import { useHydrated } from '../hooks/useHydrated'
import { readViewer, saveViewer } from '../lib/viewer-cache'
import { MAX_RAIL_WIDTH, MIN_RAIL_WIDTH, useRail } from '../hooks/useRail'
import { useI18n } from '../i18n'
import type { TranslationKey } from '../i18n'

const navLinks = [
  { to: '/', label: 'nav.home', icon: Home },
  { to: '/search', label: 'nav.search', icon: Search },
  { to: '/explore', label: 'nav.explore', icon: Compass },
  { to: '/watch', label: 'nav.watch', icon: Clapperboard },
  { to: '/messages', label: 'nav.messages', icon: MessageSquare },
  { to: '/notifications', label: 'nav.notifications', icon: Bell },
  { to: '/profile/$username', label: 'nav.profile', icon: User },
]

export default function LeftRail({ booted = true }: { booted?: boolean }) {
  const location = useLocation()
  const { t } = useI18n()
  const { collapsed, toggle, width, setWidth } = useRail()
  const resizeStart = useRef<{ x: number; width: number } | null>(null)
  const RailIcon = collapsed ? PanelLeftOpen : PanelLeft
  const hydrated = useHydrated()
  // The signed-in member is the only source for the user chip — never a
  // hardcoded name, or it disagrees with /profile/me. Wait for hydration so
  // SSR and the first client render agree on the placeholder. During boot
  // there is no bearer yet, so the identity comes from the local cache.
  const { data } = useQuery(MeDocument, { skip: !hydrated || !booted })
  const cached = hydrated ? readViewer() : null
  const displayName = hydrated
    ? (data?.me.displayName ?? cached?.displayName ?? t('rail.you'))
    : t('rail.you')
  const username = hydrated ? (data?.me.username ?? cached?.username ?? '') : ''
  const avatarUrl = hydrated && booted ? (data?.me.avatarUrl ?? null) : null

  useEffect(() => {
    if (data?.me) {
      saveViewer({ username: data.me.username, displayName: data.me.displayName })
    }
  }, [data?.me])

  return (
    <aside
      className={`fixed left-0 top-0 bottom-0 z-20 flex flex-col border-r border-[var(--line)] bg-[var(--surface)] py-4 backdrop-blur-md ${collapsed ? 'px-2' : 'px-3'}`}
      style={{ width }}
      aria-label={t('rail.main')}
    >
      <div className={`flex items-center gap-2 ${collapsed ? 'mb-6' : 'mb-4'}`}>
        {!collapsed && (
          <Link
            to="/"
            aria-label={t('rail.brand')}
            className="flex min-w-0 items-center gap-2 no-underline"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--brand)] text-base font-bold text-white shadow-sm">C</span>
            <span className="truncate text-sm font-bold tracking-tight text-[var(--sea-ink)]">Chafgram</span>
          </Link>
        )}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={collapsed ? t('nav.expand') : t('nav.collapse')}
          onClick={toggle}
          className={`size-8 shrink-0 text-[var(--sea-ink-soft)] ${collapsed ? 'mx-auto' : 'ml-auto'}`}
        >
          <RailIcon className="size-5" aria-hidden="true" />
        </Button>
      </div>

      <nav className="flex-1 space-y-1">
        {navLinks.map((link) => {
          const Icon = link.icon
          const isActive = link.to === '/profile/$username'
            ? location.pathname.startsWith('/profile/')
            : link.to === '/watch'
              ? location.pathname === '/watch' || location.pathname.startsWith('/watch/')
              : location.pathname === link.to
          return (
            <Link
              key={link.label}
              to={link.to}
              params={link.to === '/profile/$username' ? { username: 'me' } : undefined}
              aria-label={collapsed ? t(link.label as TranslationKey) : undefined}
              className={`relative flex items-center gap-3 rounded-xl py-2.5 text-sm font-medium transition no-underline ${
                collapsed ? 'justify-center px-2' : 'px-3'
              } ${
                isActive
                  ? '!bg-[var(--brand-light)] !text-[var(--brand-dark)] font-semibold'
                  : '!text-[var(--sea-ink-soft)] hover:!bg-[var(--brand-light)]/50'
              }`}
            >
              <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
              {!collapsed && t(link.label as TranslationKey)}
            </Link>
          )
        })}
      </nav>

      <div className="mt-auto pt-6">
        <AccountMenu
          displayName={displayName}
          username={username}
          avatarUrl={avatarUrl}
          collapsed={collapsed}
          isAdmin={data?.me.role === 'admin'}
        />
      </div>

      {!collapsed && (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label={t('rail.resize')}
          aria-valuenow={width}
          aria-valuemin={MIN_RAIL_WIDTH}
          aria-valuemax={MAX_RAIL_WIDTH}
          tabIndex={0}
          onPointerDown={(event) => {
            if (event.pointerId !== undefined) event.currentTarget.setPointerCapture?.(event.pointerId)
            resizeStart.current = { x: event.clientX, width }
          }}
          onPointerMove={(event) => {
            const start = resizeStart.current
            if (!start) return
            setWidth(start.width + event.clientX - start.x)
          }}
          onPointerUp={() => { resizeStart.current = null }}
          onPointerCancel={() => { resizeStart.current = null }}
          onKeyDown={(event) => {
            if (event.key === 'ArrowRight') {
              event.preventDefault()
              setWidth(width + 16)
            } else if (event.key === 'ArrowLeft') {
              event.preventDefault()
              setWidth(width - 16)
            } else if (event.key === 'Home') {
              event.preventDefault()
              setWidth(MIN_RAIL_WIDTH)
            } else if (event.key === 'End') {
              event.preventDefault()
              setWidth(MAX_RAIL_WIDTH)
            }
          }}
          className="absolute inset-y-0 right-0 z-30 w-1.5 cursor-col-resize touch-none bg-transparent transition-colors hover:bg-[var(--brand-light)] focus-visible:bg-[var(--brand-light)] focus-visible:outline-none"
        />
      )}
    </aside>
  )
}
