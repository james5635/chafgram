import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from '@tanstack/react-router'
import { ChevronRight, LogOut, Settings, Shield } from 'lucide-react'
import { useI18n } from '../i18n'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from './ui/dropdown-menu'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './ui/dialog'
import SettingsPanel from './SettingsPanel'
import { useBusy } from '../hooks/useBusy'
import { clearAccessToken } from '../lib/auth-client'
import { clearViewer } from '../lib/viewer-cache'
import { logoutRequest } from '../lib/session-server'

interface AccountMenuProps {
  displayName: string
  username: string
  avatarUrl?: string | null
  collapsed?: boolean
  isAdmin?: boolean
}

/** The signed-in member's chip and its shadcn DropdownMenu (Settings / Sign out). */
export default function AccountMenu({ displayName, username, avatarUrl, collapsed = false, isAdmin = false }: AccountMenuProps) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const { busy, run } = useBusy()
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    setOpen(false)
  }, [location.pathname])

  function handleSignOut() {
    void run(async () => {
      try {
        await logoutRequest({})
      } catch {
        // The BFF signals re-login even on a failed logout; either way the
        // local token must go and the session guard navigates to /login.
      } finally {
        clearAccessToken()
        clearViewer()
      }
    })
  }

  return (
    <>
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="sm"
            nativeButton
            aria-label={t('nav.account')}
            className={`flex w-full items-center gap-2 rounded-xl px-2 py-2 text-left no-underline ${collapsed ? 'justify-center' : ''}`}
          >
            <Avatar className="h-8 w-8" aria-label={displayName}>
              {avatarUrl && <AvatarImage src={avatarUrl} alt={displayName} />}
              <AvatarFallback name={displayName} seed={username} />
            </Avatar>
            {!collapsed && (
              <>
                <span className="min-w-0 flex-1 leading-none">
                  <span className="block truncate text-sm font-semibold text-[var(--sea-ink)]">{displayName}</span>
                  <span className="block truncate text-[0.7rem] text-[var(--sea-ink-soft)]">
                    {username ? `@${username}` : '…'}
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-[var(--sea-ink-soft)]" aria-hidden="true" />
              </>
            )}
          </Button>
        }
      />
      <DropdownMenuContent
        side="top"
        align="start"
        aria-label={t('nav.accountOptions')}
        className="w-56 border-[var(--line)] bg-[var(--surface-strong)] backdrop-blur-md"
      >
        {isAdmin && (
          <DropdownMenuItem
            render={
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setOpen(false)
                  void navigate({ to: '/admin' })
                }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left"
              >
                <Shield className="h-4 w-4 shrink-0" aria-hidden="true" />
                {t('account.admin')}
              </Button>
            }
          />
        )}
        <DropdownMenuItem
          render={
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => {
                setOpen(false)
                setSettingsOpen(true)
              }}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left"
            >
              <Settings className="h-4 w-4 shrink-0" aria-hidden="true" />
              {t('account.settings')}
            </Button>
          }
        />
        <DropdownMenuItem
          render={
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={handleSignOut}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left"
            >
              <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
              {busy ? t('account.signingOut') : t('account.signOut')}
            </Button>
          }
        />
      </DropdownMenuContent>
    </DropdownMenu>
      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DialogContent className="flex h-[100dvh] w-full max-w-none flex-col gap-4 overflow-hidden rounded-none p-5 sm:h-[34rem] sm:w-[46rem] sm:max-w-[calc(100vw-2rem)] sm:rounded-xl">
          <DialogHeader>
            <DialogTitle>{t('settings.title')}</DialogTitle>
            <DialogDescription className="sr-only">{t('settings.title')}</DialogDescription>
          </DialogHeader>
          <SettingsPanel />
        </DialogContent>
      </Dialog>
    </>
  )
}
