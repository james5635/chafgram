import { useMutation } from '@apollo/client/react'
import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import ThemeToggle from '../components/ThemeToggle'
import AppShell from '../components/AppShell'
import { SetLanguageDocument } from '../generated/graphql'
import { useI18n } from '../i18n'
import type { Language } from '../i18n'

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
          <section className="island-shell rise-in rounded-xl p-6 sm:p-8">
            <p className="island-kicker mb-4">{t('settings.appearance')}</p>
            <div className="flex items-center gap-3">
              <ThemeToggle />
            </div>
          </section>

          <section className="island-shell rise-in rounded-xl p-6 sm:p-8">
            <p className="island-kicker mb-4">{t('settings.language')}</p>
            <p className="m-0 mb-4 text-sm text-[var(--sea-ink-soft)]">{t('settings.languageHint')}</p>
            {error && <p role="alert" className="m-0 mb-3 text-sm text-[#9f3030]">{t('settings.languageError')}</p>}
            <div className="flex flex-wrap gap-2" role="group" aria-label={t('settings.language')}>
              {(['en', 'ja'] as const).map((choice) => (
                <button
                  key={choice}
                  type="button"
                  aria-pressed={language === choice}
                  onClick={() => void chooseLanguage(choice)}
                  className={`rounded-full border px-4 py-2 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)] ${
                    language === choice
                      ? 'border-[var(--brand)] bg-[var(--brand-light)] text-[var(--brand-dark)]'
                      : 'border-[var(--line)] text-[var(--sea-ink-soft)] hover:bg-[var(--brand-light)]/50'
                  }`}
                >
                  {choice === 'en' ? t('settings.english') : t('settings.japanese')}
                </button>
              ))}
            </div>
          </section>

          <section className="island-shell rise-in rounded-xl p-6 sm:p-8">
            <p className="island-kicker mb-4">{t('settings.notifications')}</p>
            <div className="space-y-4">
              <label className="flex items-center justify-between px-4 py-3 cursor-pointer group">
                <span>
                  <p className="m-0 text-sm text-[var(--sea-ink)]">{t('settings.newFollowers')}</p>
                  <p className="m-0 mt-0.5 text-[0.75rem] text-[var(--sea-ink-soft)]">{t('settings.newFollowersHint')}</p>
                </span>
                <input type="checkbox" className="rounded border-[var(--line)] text-[var(--lagoon)] focus:ring-[var(--lagoon)]" defaultChecked />
              </label>
              <label className="flex items-center justify-between px-4 py-3 cursor-pointer group">
                <span>
                  <p className="m-0 text-sm text-[var(--sea-ink)]">{t('settings.comments')}</p>
                  <p className="m-0 mt-0.5 text-[0.75rem] text-[var(--sea-ink-soft)]">{t('settings.commentsHint')}</p>
                </span>
                <input type="checkbox" className="rounded border-[var(--line)] text-[var(--lagoon)] focus:ring-[var(--lagoon)]" defaultChecked />
              </label>
              <label className="flex items-center justify-between px-4 py-3 cursor-pointer group">
                <span>
                  <p className="m-0 text-sm text-[var(--sea-ink)]">{t('settings.directMessages')}</p>
                  <p className="m-0 mt-0.5 text-[0.75rem] text-[var(--sea-ink-soft)]">{t('settings.directMessagesHint')}</p>
                </span>
                <input type="checkbox" className="rounded border-[var(--line)] text-[var(--lagoon)] focus:ring-[var(--lagoon)]" defaultChecked />
              </label>
            </div>
          </section>
        </section>
      </main>
    </AppShell>
  )
}
