import { useMutation, useQuery } from '@apollo/client/react'
import { useState } from 'react'
import { Bell, Building2, Languages, Palette, Shield, UserRound } from 'lucide-react'
import ThemePicker from './ThemePicker'
import CloseFriendsManager from './CloseFriendsManager'
import { MeDocument, SetLanguageDocument, UpdateWorkspaceDocument, WorkspaceDocument } from '../generated/graphql'
import { useI18n } from '../i18n'
import type { Language } from '../i18n'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

/** Settings content, shown in the account-menu dialog with a section nav. */
const navItem =
  'h-auto flex-none justify-start gap-3 rounded-xl px-3 py-2.5 text-sm font-medium data-active:bg-[var(--brand-light)] data-active:text-[var(--brand-dark)]'

export default function SettingsPanel() {
  const { t, language, setLanguage } = useI18n()
  const { data, loading } = useQuery(MeDocument)
  const [saveLanguage] = useMutation(SetLanguageDocument)
  const [error, setError] = useState(false)
  const [themeOpen, setThemeOpen] = useState(false)
  const [ttlOverride, setTtlOverride] = useState<string | null>(null)
  const [autoAdvanceOverride, setAutoAdvanceOverride] = useState<string | null>(null)
  const [workspaceSaved, setWorkspaceSaved] = useState(false)
  const [workspaceError, setWorkspaceError] = useState(false)
  const me = data?.me
  const isAdmin = me?.role === 'admin'
  const { data: workspaceData } = useQuery(WorkspaceDocument, { skip: !isAdmin })
  const [updateWorkspace, { loading: savingWorkspace }] = useMutation(UpdateWorkspaceDocument)
  const ttl = ttlOverride ?? String(workspaceData?.workspace.storyTtlHours ?? '')
  const autoAdvance = autoAdvanceOverride ?? String(workspaceData?.workspace.storyAutoAdvanceSeconds ?? '')

  async function saveWorkspace() {
    setWorkspaceSaved(false)
    setWorkspaceError(false)
    try {
      await updateWorkspace({
        variables: { storyTtlHours: Number(ttl), storyAutoAdvanceSeconds: Number(autoAdvance) },
      })
      setWorkspaceSaved(true)
    } catch {
      setWorkspaceError(true)
    }
  }

  async function chooseLanguage(next: Language) {
    if (next === language) return
    const previous = language
    setError(false)
    setLanguage(next)
    try {
      await saveLanguage({ variables: { language: next } })
    } catch {
      setLanguage(previous)
      setError(true)
    }
  }

  return (
    <Tabs defaultValue="general" orientation="vertical" className="flex min-h-0 flex-1 flex-col gap-5 sm:flex-row">
      <TabsList className="h-fit w-full justify-start gap-1 bg-transparent p-0 sm:w-48 sm:shrink-0">
        <TabsTrigger value="general" className={navItem}>
          <UserRound aria-hidden="true" />
          {t('settings.general')}
        </TabsTrigger>
        <TabsTrigger value="appearance" className={navItem}>
          <Palette aria-hidden="true" />
          {t('settings.appearance')}
        </TabsTrigger>
        <TabsTrigger value="language" className={navItem}>
          <Languages aria-hidden="true" />
          {t('settings.language')}
        </TabsTrigger>
        <TabsTrigger value="notifications" className={navItem}>
          <Bell aria-hidden="true" />
          {t('settings.notifications')}
        </TabsTrigger>
        <TabsTrigger value="privacy" className={navItem}>
          <Shield aria-hidden="true" />
          {t('settings.privacy')}
        </TabsTrigger>
        {isAdmin && (
          <TabsTrigger value="workspace" className={navItem}>
            <Building2 aria-hidden="true" />
            {t('settings.workspace')}
          </TabsTrigger>
        )}
      </TabsList>

      <div className="min-w-0 flex-1 overflow-y-auto">
        <TabsContent value="general">
          {loading || !me ? (
            <div className="flex items-center gap-3" aria-busy="true">
              <Skeleton className="size-12 rounded-full" />
              <div className="space-y-2">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-20" />
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <Avatar className="size-12" aria-label={me.displayName}>
                {me.avatarUrl && <AvatarImage src={me.avatarUrl} alt={me.displayName} />}
                <AvatarFallback name={me.displayName} seed={me.username} />
              </Avatar>
              <div className="min-w-0">
                <p className="m-0 truncate text-sm font-semibold text-[var(--sea-ink)]">{me.displayName}</p>
                <p className="m-0 truncate text-xs text-[var(--sea-ink-soft)]">@{me.username}</p>
              </div>
              <Badge variant="secondary" className="ml-auto capitalize">{me.role}</Badge>
            </div>
          )}
        </TabsContent>

        <TabsContent value="appearance" className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <p className="m-0 text-sm font-semibold text-[var(--sea-ink)]">{t('theme.label')}</p>
            <Button type="button" variant="outline" size="sm" onClick={() => setThemeOpen(true)}>
              {t('theme.change')}
            </Button>
          </div>
          <ThemePicker open={themeOpen} onOpenChange={setThemeOpen} />
        </TabsContent>

        <TabsContent value="language" className="space-y-4">
          <p className="m-0 text-sm text-[var(--sea-ink-soft)]">{t('settings.languageHint')}</p>
          {error && (
            <Alert variant="destructive" className="m-0">
              <AlertDescription>{t('settings.languageError')}</AlertDescription>
            </Alert>
          )}
          <ToggleGroup
            value={[language]}
            onValueChange={(value) => {
              const next = Array.isArray(value) ? value[0] : value
              if (next === 'en' || next === 'ja') void chooseLanguage(next)
            }}
            aria-label={t('settings.language')}
            className="flex flex-wrap gap-2"
          >
            <ToggleGroupItem value="en" className="aria-pressed:bg-[var(--brand-light)] aria-pressed:text-[var(--brand-dark)]">{t('settings.english')}</ToggleGroupItem>
            <ToggleGroupItem value="ja" className="aria-pressed:bg-[var(--brand-light)] aria-pressed:text-[var(--brand-dark)]">{t('settings.japanese')}</ToggleGroupItem>
          </ToggleGroup>
        </TabsContent>

        <TabsContent value="notifications">
          <div className="flex flex-col gap-4">
            <label htmlFor="notify-followers" className="flex items-center justify-between px-4 py-3 cursor-pointer group">
              <span>
                <p className="m-0 text-sm text-[var(--sea-ink)]">{t('settings.newFollowers')}</p>
                <p className="m-0 mt-0.5 text-[0.75rem] text-[var(--sea-ink-soft)]">{t('settings.newFollowersHint')}</p>
              </span>
              <Checkbox id="notify-followers" defaultChecked />
            </label>
            <label htmlFor="notify-comments" className="flex items-center justify-between px-4 py-3 cursor-pointer group">
              <span>
                <p className="m-0 text-sm text-[var(--sea-ink)]">{t('settings.comments')}</p>
                <p className="m-0 mt-0.5 text-[0.75rem] text-[var(--sea-ink-soft)]">{t('settings.commentsHint')}</p>
              </span>
              <Checkbox id="notify-comments" defaultChecked />
            </label>
            <label htmlFor="notify-messages" className="flex items-center justify-between px-4 py-3 cursor-pointer group">
              <span>
                <p className="m-0 text-sm text-[var(--sea-ink)]">{t('settings.directMessages')}</p>
                <p className="m-0 mt-0.5 text-[0.75rem] text-[var(--sea-ink-soft)]">{t('settings.directMessagesHint')}</p>
              </span>
              <Checkbox id="notify-messages" defaultChecked />
            </label>
          </div>
        </TabsContent>

        <TabsContent value="privacy">
          <CloseFriendsManager />
        </TabsContent>

        <TabsContent value="workspace">
          {!workspaceData ? (
            <Skeleton className="h-40 w-full" />
          ) : (
            <div className="flex flex-col gap-4">
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="story-ttl">{t('workspace.storyExpiry')}</FieldLabel>
                  <Input
                    id="story-ttl"
                    type="number"
                    min={1}
                    max={168}
                    value={ttl}
                    onChange={(event) => setTtlOverride(event.target.value)}
                  />
                  <p className="m-0 text-xs text-[var(--sea-ink-soft)]">{t('workspace.storyExpiryHint')}</p>
                </Field>
                <Field>
                  <FieldLabel htmlFor="story-auto-advance">{t('workspace.autoAdvance')}</FieldLabel>
                  <Input
                    id="story-auto-advance"
                    type="number"
                    min={2}
                    max={15}
                    value={autoAdvance}
                    onChange={(event) => setAutoAdvanceOverride(event.target.value)}
                  />
                  <p className="m-0 text-xs text-[var(--sea-ink-soft)]">{t('workspace.autoAdvanceHint')}</p>
                </Field>
              </FieldGroup>

              <Button type="button" onClick={() => void saveWorkspace()} disabled={savingWorkspace} className="self-start">
                {t('workspace.save')}
              </Button>

              {workspaceSaved && (
                <Alert>
                  <AlertDescription>{t('workspace.saved')}</AlertDescription>
                </Alert>
              )}
              {workspaceError && (
                <Alert variant="destructive">
                  <AlertDescription>{t('workspace.failed')}</AlertDescription>
                </Alert>
              )}
            </div>
          )}
        </TabsContent>
      </div>
    </Tabs>
  )
}
