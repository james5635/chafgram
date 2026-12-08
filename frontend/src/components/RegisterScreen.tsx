import { Link, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { useI18n } from '../i18n'
import { BusyOverlay } from './BusyOverlay'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { useBusy } from '../hooks/useBusy'
import { setAccessToken } from '../lib/auth-client'
import {
  isEmailValid,
  isPasswordValid,
  isUsernameValid,
  passwordStrength,
} from '../lib/register-validation'
import { registerRequest } from '../lib/session-server'

interface FieldErrors {
  username?: string
  email?: string
  password?: string
  confirm?: string
  form?: string
}

/** Open self-serve registration: creates the account and signs the member in. */
export default function RegisterScreen() {
  const navigate = useNavigate()
  const { t } = useI18n()
  const { busy, run } = useBusy()
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState<FieldErrors>({})
  const strength = passwordStrength(password)
  const busyLabel = t('register.creating')

  function validate(): FieldErrors {
    const next: FieldErrors = {}
    if (!isUsernameValid(username)) next.username = t('register.usernameInvalid')
    if (!isEmailValid(email)) next.email = t('register.emailInvalid')
    if (!isPasswordValid(password)) next.password = t('register.passwordWeak')
    if (confirm !== password) next.confirm = t('register.passwordMismatch')
    return next
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    const next = validate()
    setErrors(next)
    if (Object.keys(next).length > 0) return

    await run(async () => {
      try {
        const result = await registerRequest({
          data: { username: username.trim().toLowerCase(), email: email.trim(), password },
        })
        if (result.ok && result.accessToken) {
          // The refresh cookie is already set by the backend response; only the
          // access token lives in memory for the BFF calls after navigation.
          setAccessToken(result.accessToken)
          await navigate({ to: '/onboarding' })
          return
        }
        if (result.code === 'USERNAME_TAKEN') {
          setErrors({ username: t('register.usernameTaken') })
        } else if (result.code === 'EMAIL_TAKEN') {
          setErrors({ email: t('register.emailTaken') })
        } else {
          setErrors({ form: t('register.failed') })
        }
      } catch {
        setErrors({ form: t('register.failed') })
      }
    })
  }

  const canSubmit = Boolean(username && email && password && confirm) && !busy

  return (
    <>
      <span className="sr-only" role="status" aria-live="polite">{busy ? busyLabel : ''}</span>
      <main className="min-h-[calc(100vh-13rem)] flex items-center justify-center px-4 pb-8 pt-14">
        <section className="island-shell rise-in rounded-xl p-8 sm:p-12 max-w-md w-full relative" aria-busy={busy}>
          <div inert={busy ? true : undefined}>
            <div className="flex flex-col items-center gap-4 mb-6">
              <span className="inline-flex items-center gap-2 rounded-full border border-[var(--chip-line)] bg-[var(--chip-bg)] px-3 py-1.5 text-sm font-semibold text-[var(--sea-ink)] shadow-[0_8px_24px_rgba(30,90,72,0.08)]">
                <span className="h-2 w-2 rounded-full bg-[linear-gradient(90deg,var(--accent-400),var(--accent-300))]" />
                Chafgram
              </span>
              <p className="island-kicker mb-1">{t('register.subtitle')}</p>
              <h1 className="display-title mb-2 text-3xl font-bold text-[var(--sea-ink)] leading-[1.02] sm:text-4xl">
                {t('register.title')}
              </h1>
            </div>

            <form className="mt-5 space-y-3" onSubmit={submit} noValidate>
              <FieldGroup>
                <Field data-invalid={errors.username ? true : undefined}>
                  <FieldLabel htmlFor="register-username" className="text-sm font-semibold text-[var(--sea-ink)]">
                    {t('register.username')}
                  </FieldLabel>
                  <Input
                    id="register-username"
                    value={username}
                    onChange={(event) => setUsername(event.target.value)}
                    autoComplete="username"
                    maxLength={30}
                    aria-invalid={errors.username ? true : undefined}
                    aria-describedby={errors.username ? 'register-username-error' : undefined}
                    className="demo-input"
                  />
                  {errors.username && (
                    <p id="register-username-error" role="alert" className="m-0 text-sm text-destructive">
                      {errors.username}
                    </p>
                  )}
                </Field>

                <Field data-invalid={errors.email ? true : undefined}>
                  <FieldLabel htmlFor="register-email" className="text-sm font-semibold text-[var(--sea-ink)]">
                    {t('register.email')}
                  </FieldLabel>
                  <Input
                    id="register-email"
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    autoComplete="email"
                    aria-invalid={errors.email ? true : undefined}
                    aria-describedby={errors.email ? 'register-email-error' : undefined}
                    className="demo-input"
                  />
                  {errors.email && (
                    <p id="register-email-error" role="alert" className="m-0 text-sm text-destructive">
                      {errors.email}
                    </p>
                  )}
                </Field>

                <Field data-invalid={errors.password ? true : undefined}>
                  <FieldLabel htmlFor="register-password" className="text-sm font-semibold text-[var(--sea-ink)]">
                    {t('register.password')}
                  </FieldLabel>
                  <Input
                    id="register-password"
                    type="password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete="new-password"
                    aria-invalid={errors.password ? true : undefined}
                    aria-describedby="register-password-strength"
                    className="demo-input"
                  />
                  {password && (
                    <p id="register-password-strength" aria-live="polite" className="m-0 text-xs text-[var(--sea-ink-soft)]">
                      {t(`register.strength.${strength}`)}
                    </p>
                  )}
                  {errors.password && (
                    <p role="alert" className="m-0 text-sm text-destructive">{errors.password}</p>
                  )}
                </Field>

                <Field data-invalid={errors.confirm ? true : undefined}>
                  <FieldLabel htmlFor="register-confirm" className="text-sm font-semibold text-[var(--sea-ink)]">
                    {t('register.confirmPassword')}
                  </FieldLabel>
                  <Input
                    id="register-confirm"
                    type="password"
                    value={confirm}
                    onChange={(event) => setConfirm(event.target.value)}
                    autoComplete="new-password"
                    aria-invalid={errors.confirm ? true : undefined}
                    className="demo-input"
                  />
                  {errors.confirm && (
                    <p role="alert" className="m-0 text-sm text-destructive">{errors.confirm}</p>
                  )}
                </Field>
              </FieldGroup>

              {errors.form && (
                <Alert variant="destructive" className="m-0 p-2 text-sm">
                  <AlertDescription>{errors.form}</AlertDescription>
                </Alert>
              )}

              <Button type="submit" variant="lagoon" disabled={!canSubmit} className="w-full">
                {busy ? busyLabel : t('register.createAccount')}
              </Button>
            </form>

            <div className="mt-6 border-t border-[var(--line)] pt-6">
              <p className="mb-3 text-sm text-[var(--sea-ink-soft)]">
                {t('register.haveAccount')}{' '}
                <Link
                  to="/login"
                  className="font-semibold text-[var(--lagoon-deep)] no-underline transition hover:text-[var(--lagoon)]"
                >
                  {t('register.signIn')}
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
