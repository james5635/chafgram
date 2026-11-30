import { Link, useLocation } from '@tanstack/react-router'
import { useQuery } from '@apollo/client/react'
import { Home, Search, Compass, MessageSquare, Bell, User, Plus, PanelLeft, PanelLeftOpen } from 'lucide-react'
import { MeDocument } from '@/generated/graphql'
import { Button } from '@/components/ui/button'
import AccountMenu from './AccountMenu'
import { useHydrated } from '../hooks/useHydrated'
import { useRail } from '../hooks/useRail'

const navLinks = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/search', label: 'Search', icon: Search },
  { to: '/explore', label: 'Explore', icon: Compass },
  { to: '/messages', label: 'Messages', icon: MessageSquare, badge: 3 },
  { to: '/notifications', label: 'Notifications', icon: Bell, badge: 5 },
  { to: '/profile/$username', label: 'Profile', icon: User },
]

export default function LeftRail() {
  const location = useLocation()
  const { collapsed, toggle } = useRail()
  const RailIcon = collapsed ? PanelLeftOpen : PanelLeft
  const hydrated = useHydrated()
  // The signed-in member is the only source for the user chip — never a
  // hardcoded name, or it disagrees with /profile/me. Wait for hydration so
  // SSR and the first client render agree on the placeholder.
  const { data } = useQuery(MeDocument, { skip: !hydrated })
  const displayName = hydrated ? (data?.me.displayName ?? 'You') : 'You'
  const username = hydrated ? (data?.me.username ?? '') : ''

  return (
    <aside
      className={`fixed left-0 top-0 bottom-0 z-20 flex flex-col border-r border-[var(--line)] bg-[var(--surface)] py-4 backdrop-blur-md ${collapsed ? 'w-16 px-2' : 'w-64 px-3'}`}
      aria-label="Main navigation"
    >
      <div className={`mb-4 flex items-center ${collapsed ? 'flex-col gap-2' : 'gap-2'}`}>
        <Link
          to="/"
          aria-label="Chafgram home"
          className="flex min-w-0 items-center gap-2 no-underline"
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--brand)] text-base font-bold text-white shadow-sm">C</span>
          {!collapsed && (
            <span className="truncate text-sm font-bold tracking-tight text-[var(--sea-ink)]">Chafgram</span>
          )}
        </Link>
        <button
          type="button"
          aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'}
          onClick={toggle}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--sea-ink-soft)] transition hover:bg-[var(--brand-light)] hover:text-[var(--sea-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]"
        >
          <RailIcon className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <nav className="flex-1 space-y-1">
        {navLinks.map((link) => {
          const Icon = link.icon
          const isActive = link.to === '/profile/$username'
            ? location.pathname.startsWith('/profile/')
            : location.pathname === link.to
          return (
            <Link
              key={link.label}
              to={link.to}
              params={link.to === '/profile/$username' ? { username: 'me' } : undefined}
              aria-label={collapsed ? link.label : undefined}
              className={`relative flex items-center gap-3 rounded-xl py-2.5 text-sm font-medium transition no-underline ${
                collapsed ? 'justify-center px-2' : 'px-3'
              } ${
                isActive
                  ? '!bg-[var(--brand-light)] !text-[var(--brand-dark)] font-semibold'
                  : '!text-[var(--sea-ink-soft)] hover:!bg-[var(--brand-light)]/50'
              }`}
            >
              <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
              {!collapsed && link.label}
              {link.badge && (
                <span
                  className={`inline-flex h-5 w-5 items-center justify-center rounded-full border border-white bg-[var(--brand)] px-1 text-[0.625rem] font-bold text-white shadow-sm ${
                    collapsed ? 'absolute -right-0.5 -top-0.5 h-4 w-4 text-[0.55rem]' : 'ml-auto'
                  }`}
                >
                  {link.badge}
                </span>
              )}
            </Link>
          )
        })}
      </nav>

      <div className="mt-auto pt-6 space-y-3">
        <Button className="w-full gap-2" asChild aria-label="Create post">
          <Link to="/compose" className="flex items-center justify-center gap-2">
            <Plus className="h-4 w-4" aria-hidden="true" />
            {!collapsed && 'Create Post'}
          </Link>
        </Button>
        <AccountMenu displayName={displayName} username={username} collapsed={collapsed} />
      </div>
    </aside>
  )
}
