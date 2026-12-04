import { useMutation } from '@apollo/client/react'
import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import ThemeToggle from '../components/ThemeToggle'
import AppShell from '../components/AppShell'
import { SetLanguageDocument } from '../generated/graphql'
import { useI18n } from '../i18n'
import type { Language } from '../i18n'
import { Checkbox } from '@/components/ui/checkbox'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Card } from '@/components/ui/card'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

export const Route = createFileRoute('/settings')({
  component: Settings,
})

export function Settings() {
  const { t, language, setLanguage } = useI18n()
  const [saveLanguage] = useMutation(SetLanguageDocument)
  const [error, setError] = useState(false)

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
    <AppShell>
      <main className="page-wrap px-4 pb-8 max-w-2xl">
        <header className="mb-8 flex items-center gap-3">
          <Link to="/" className="text-[var(--sea-ink-soft)] no-underline transition hover:text-[var(--sea-ink)]">
            <ArrowLeft className="h-5 w-5 mr-1" aria-hidden="true" />
            {t('settings.back')}
          </Link>
          <h1 className="m-0 text-xl font-bold text-[var(--sea-ink)] sm:text-2xl">{t('settings.title')}</h1>
        </header>

        <section className="space-y-8">
          <Card className="rise-in rounded-xl p-6 sm:p-8">
            <p className="island-kicker mb-4">{t('settings.appearance')}</p>
            <div className="flex items-center gap-3">
              <ThemeToggle />
            </div>
          </Card>

          <Card className="rise-in rounded-xl p-6 sm:p-8">
            <p className="island-kicker mb-4">{t('settings.language')}</p>
            <p className="m-0 mb-4 text-sm text-[var(--sea-ink-soft)]">{t('settings.languageHint')}</p>
            {error && (
              <Alert variant="destructive" className="m-0 mb-3">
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
          </Card>

          <Card className="rise-in rounded-xl p-6 sm:p-8">
            <p className="island-kicker mb-4">{t('settings.notifications')}</p>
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
          </Card>
        </section>
      </main>
    </AppShell>
  )
}
