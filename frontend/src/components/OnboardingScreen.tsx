import { useEffect, useRef, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useMutation } from '@apollo/client/react'
import { Camera, X } from 'lucide-react'
import { useI18n } from '../i18n'
import { useBusy } from '../hooks/useBusy'
import { useSessionGuard } from '../hooks/useSessionGuard'
import { uploadMedia } from '../lib/media-upload-client'
import {
  MAX_BIO,
  MAX_SKILLS,
  addSkill as appendSkill,
  removeSkill as removeSkillFrom,
} from '../lib/profile-form'
import { UpdateProfileDocument } from '../generated/graphql'
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar'
import { Alert, AlertDescription } from './ui/alert'
import { Badge } from './ui/badge'
import { Button } from './ui/button'
import { Field, FieldGroup, FieldLabel } from './ui/field'
import { Input } from './ui/input'
import { Skeleton } from './ui/skeleton'
import { Textarea } from './ui/textarea'

/**
 * Post-registration profile setup. Prefills once from the signed-in member and
 * never overwrites edits when the `me` query re-renders.
 */
export default function OnboardingScreen() {
  const navigate = useNavigate()
  const { t, te } = useI18n()
  const { me, loading } = useSessionGuard()
  const { busy, run } = useBusy()
  const [updateProfile] = useMutation(UpdateProfileDocument)

  const [displayName, setDisplayName] = useState('')
  const [bio, setBio] = useState('')
  const [skills, setSkills] = useState<string[]>([])
  const [skillInput, setSkillInput] = useState('')
  const [skillError, setSkillError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [pendingAvatar, setPendingAvatar] = useState<File | null>(null)
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const initialized = useRef(false)

  useEffect(() => {
    if (!me || initialized.current) return
    initialized.current = true
    setDisplayName(me.displayName)
    setBio(me.bio ?? '')
    setSkills(me.skills ?? [])
  }, [me])

  function addSkill(raw: string) {
    const result = appendSkill(skills, raw)
    if (result.error === 'length') {
      setSkillError(t('profile.skillLength'))
      return
    }
    if (result.error === 'limit') {
      setSkillError(t('profile.skillLimit'))
      return
    }
    setSkills(result.skills)
    setSkillInput('')
    setSkillError(null)
  }

  async function save(event: React.FormEvent) {
    event.preventDefault()
    const trimmed = displayName.trim()
    if (!trimmed) return
    setFormError(null)

    await run(async () => {
      try {
        let avatarMediaId: string | undefined
        if (pendingAvatar) {
          const uploaded = await uploadMedia(pendingAvatar, { onProgress: () => {} })
          avatarMediaId = String(uploaded.id)
        }
        await updateProfile({
          variables: {
            displayName: trimmed,
            bio: bio.trim(),
            skills,
            ...(avatarMediaId ? { avatarMediaId } : {}),
          },
        })
        await navigate({ to: '/' })
      } catch (error) {
        setFormError(te(error))
      }
    })
  }

  if (loading || !me) {
    return (
      <main className="min-h-screen bg-[var(--bg-base)] px-4 py-10">
        <section className="island-shell mx-auto flex max-w-md flex-col gap-4 rounded-xl p-8" aria-busy="true">
          <Skeleton className="size-20 rounded-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-10 w-40" />
        </section>
      </main>
    )
  }

  const avatarSrc = avatarPreview ?? me.avatarUrl ?? undefined
  const busyLabel = t('onboarding.saving')

  return (
    <>
      <span className="sr-only" role="status" aria-live="polite">{busy ? busyLabel : ''}</span>
      <main className="min-h-screen bg-[var(--bg-base)] px-4 py-10">
        <section
          className="island-shell rise-in relative mx-auto max-w-md rounded-xl p-8"
          aria-busy={busy}
          aria-labelledby="onboarding-title"
        >
          <div inert={busy ? true : undefined}>
            <p className="island-kicker mb-1">{t('onboarding.step')}</p>
            <h1 id="onboarding-title" className="display-title m-0 text-3xl font-bold text-[var(--sea-ink)]">
              {t('onboarding.title')}
            </h1>
            <p className="mt-2 text-sm text-[var(--sea-ink-soft)]">{t('onboarding.subtitle')}</p>

            <form className="mt-5" onSubmit={save}>
              <FieldGroup>
                <div className="flex items-center gap-4">
                  <Avatar className="size-20" aria-label={displayName || me.username}>
                    {avatarSrc && <AvatarImage src={avatarSrc} alt="" />}
                    <AvatarFallback name={displayName || me.username} seed={me.username} />
                  </Avatar>
                  <div className="flex flex-col gap-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={busy}
                      onClick={() => fileInput.current?.click()}
                    >
                      <Camera data-icon="inline-start" />
                      {t('profile.changePhoto')}
                    </Button>
                    <input
                      ref={fileInput}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      aria-label={t('profile.changePhoto')}
                      onChange={(event) => {
                        const file = event.target.files?.[0]
                        if (!file) return
                        setPendingAvatar(file)
                        setAvatarPreview(URL.createObjectURL(file))
                      }}
                    />
                  </div>
                </div>

                <Field>
                  <FieldLabel htmlFor="onboarding-display-name">{t('profile.displayName')}</FieldLabel>
                  <Input
                    id="onboarding-display-name"
                    value={displayName}
                    maxLength={80}
                    required
                    onChange={(event) => setDisplayName(event.target.value)}
                  />
                </Field>

                <Field>
                  <div className="flex items-center justify-between">
                    <FieldLabel htmlFor="onboarding-bio">{t('profile.bio')}</FieldLabel>
                    <span id="onboarding-bio-count" className="text-xs tabular-nums text-[var(--sea-ink-soft)]">
                      {bio.length}/{MAX_BIO}
                    </span>
                  </div>
                  <Textarea
                    id="onboarding-bio"
                    value={bio}
                    rows={3}
                    maxLength={MAX_BIO}
                    aria-describedby="onboarding-bio-count"
                    onChange={(event) => setBio(event.target.value)}
                  />
                </Field>

                <Field>
                  <div className="flex items-center justify-between">
                    <FieldLabel htmlFor="onboarding-skill">{t('profile.skills')}</FieldLabel>
                    <span className="text-xs tabular-nums text-[var(--sea-ink-soft)]">
                      {skills.length}/{MAX_SKILLS}
                    </span>
                  </div>
                  <Input
                    id="onboarding-skill"
                    value={skillInput}
                    placeholder={t('profile.skillsHint')}
                    aria-label={t('profile.addSkill')}
                    onChange={(event) => setSkillInput(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ',') {
                        event.preventDefault()
                        addSkill(skillInput)
                      }
                    }}
                    onBlur={() => addSkill(skillInput)}
                  />
                  {skillError && (
                    <p role="alert" className="m-0 text-sm text-destructive">{skillError}</p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    {skills.map((skill) => (
                      <Badge key={skill} variant="secondary" className="gap-1 pr-1">
                        {skill}
                        <button
                          type="button"
                          aria-label={t('profile.removeSkill', { skill })}
                          onClick={() => setSkills((current) => removeSkillFrom(current, skill))}
                          className="rounded-full p-0.5 hover:bg-[var(--brand-light)]/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--lagoon)]"
                        >
                          <X className="size-3" aria-hidden="true" />
                        </button>
                      </Badge>
                    ))}
                  </div>
                </Field>
              </FieldGroup>

              {formError && (
                <Alert variant="destructive" className="mt-4">
                  <AlertDescription>{formError}</AlertDescription>
                </Alert>
              )}

              <div className="mt-6 flex items-center justify-between gap-2">
                <Button type="button" variant="ghost" onClick={() => void navigate({ to: '/' })}>
                  {t('onboarding.skip')}
                </Button>
                <Button type="submit" disabled={!displayName.trim() || busy}>
                  {busy ? busyLabel : t('onboarding.save')}
                </Button>
              </div>
            </form>
          </div>
        </section>
      </main>
    </>
  )
}
