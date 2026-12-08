import { Link, useNavigate } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { useQuery } from '@apollo/client/react'
import { WorkspaceDocument } from '../generated/graphql'
import { useI18n } from '../i18n'
import { BusyOverlay } from './BusyOverlay'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { useBusy } from '../hooks/useBusy'
import { useHydrated } from '../hooks/useHydrated'
import { setAccessToken } from '../lib/auth-client'
import { loginRequest } from '../lib/session-server'

/** Sign-in screen: password form wired to the token auth endpoint via the BFF. */
export default function LoginScreen() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const { busy, run } = useBusy()
  const { t, te } = useI18n()
  const busyLabel = t('auth.signingIn')
  const hydrated = useHydrated()
  const { data: workspaceData, loading: workspaceLoading } = useQuery(WorkspaceDocument)
  // The admin chooses the artwork; null keeps the default surface.
  const loginImage = workspaceData?.workspace.loginImage ?? null
  const [imageReady, setImageReady] = useState(false)
  const [imageFailed, setImageFailed] = useState(false)

  useEffect(() => {
    setImageReady(false)
    setImageFailed(false)
    if (!loginImage) return
    const image = new Image()
    // A stalled request must never leave the page blank forever.
    const timer = window.setTimeout(() => setImageFailed(true), 10_000)
    image.onload = () => {
      window.clearTimeout(timer)
      setImageReady(true)
    }
    image.onerror = () => {
      window.clearTimeout(timer)
      setImageFailed(true)
    }
    image.src = `/api/login-images/${loginImage.mediaId}`
    return () => {
      window.clearTimeout(timer)
      image.onload = null
      image.onerror = null
    }
  }, [loginImage?.mediaId])

  async function signIn(event: React.FormEvent) {
    event.preventDefault()
    if (!email || !password) return

    setError(null)
    await run(async () => {
      try {
        const result = await loginRequest({ data: { username: email, password } })
        if (result.ok) {
          // The refresh token never reaches JS; only the access token is held in
          // memory for the BFF server-function calls after navigation.
          if (result.accessToken) setAccessToken(result.accessToken)
          await navigate({ to: '/' })
        } else {
          setError(te(result))
        }
      } catch {
        setError(t('auth.serverUnreachable'))
      }
    })
  }

  const photoVisible = Boolean(loginImage) && imageReady
  // Keep SSR and the first client render identical (the server Apollo cache
  // may or may not hold the workspace), then hold the page until the chosen
  // artwork has loaded: never paint the default surface first.
  const waitingForPhoto = !hydrated || workspaceLoading
      || (Boolean(loginImage) && !imageReady && !imageFailed)

  if (waitingForPhoto) {
    return null
  }

  return (
    <>
      <span className="sr-only" role="status" aria-live="polite">{busy ? busyLabel : ''}</span>
      <main className="relative flex min-h-dvh items-center justify-center px-4 py-10">
        {photoVisible && loginImage && (
          <>
            <img
              data-testid="login-background"
              src={`/api/login-images/${loginImage.mediaId}`}
              alt=""
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-[linear-gradient(180deg,rgba(9,20,38,0.35),rgba(9,20,38,0.65))]"
            />
          </>
        )}
        <section
          data-testid="login-card"
          className="login-card rise-in relative z-10 w-full max-w-md rounded-2xl border border-[var(--line)] p-8 shadow-2xl backdrop-blur-md sm:p-12"
          aria-busy={busy}
        >
          <div inert={busy ? true : undefined}>
            <div className="flex flex-col items-center gap-4 mb-6">
              <span className="inline-flex items-center gap-2 rounded-full border border-[var(--chip-line)] bg-[var(--chip-bg)] px-3 py-1.5 text-sm font-semibold text-[var(--sea-ink)] shadow-[0_8px_24px_rgba(30,90,72,0.08)]">
                <span className="h-2 w-2 rounded-full bg-[linear-gradient(90deg,var(--accent-400),var(--accent-300))]" />
                Chafgram
              </span>
              <p className="island-kicker mb-1">{t('auth.signInToWorkspace')}</p>
              <h1 className="display-title mb-2 text-3xl font-bold text-[var(--sea-ink)] leading-[1.02] sm:text-4xl">
                {t('auth.welcomeBack')}
              </h1>
            </div>
  
            <form className="mt-5 space-y-3" onSubmit={signIn}>
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="login-username" className="text-sm font-semibold text-[var(--sea-ink)]">{t('auth.emailOrUsername')}</FieldLabel>
                  <Input
                    id="login-username"
                    type="text"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t('auth.emailPlaceholder')}
                    autoComplete="username"
                    className="demo-input"
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="login-password" className="text-sm font-semibold text-[var(--sea-ink)]">{t('auth.password')}</FieldLabel>
                  <Input
                    id="login-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t('auth.passwordPlaceholder')}
                    autoComplete="current-password"
                    className="demo-input"
                  />
                </Field>
              </FieldGroup>
              {error && (
                <Alert variant="destructive" className="m-0 p-2 text-sm">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
              <Button
                type="submit"
                variant="lagoon"
                disabled={!email || !password || busy}
                className="w-full"
              >
                {busy ? busyLabel : t('auth.continue')}
              </Button>
            </form>
  
            <div className="mt-6 border-t border-[var(--line)] pt-6">
              <p className="mb-3 text-sm text-[var(--sea-ink-soft)]">
                {t('auth.noAccount')}{' '}
                <Link
                  to="/register"
                  className="font-semibold text-[var(--lagoon-deep)] no-underline transition hover:text-[var(--lagoon)]"
                >
                  {t('auth.createAccount')}
                </Link>
              </p>
              <Link
                to="/welcome"
                className="text-sm font-semibold text-[var(--lagoon-deep)] no-underline transition hover:text-[var(--lagoon)]"
              >
                {t('auth.backToWelcome')}
              </Link>
            </div>
          </div>
          {busy && <BusyOverlay label={busyLabel} />}
        </section>
      </main>
    </>
  )
}
