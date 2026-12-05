import { useEffect, useRef, useState } from 'react'
import { useMutation } from '@apollo/client/react'
import { useBusy } from '../hooks/useBusy'
import { Camera, X } from 'lucide-react'
import { useI18n } from '../i18n'
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar'
import { Alert, AlertDescription } from './ui/alert'
import { Badge } from './ui/badge'
import { Button } from './ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './ui/dialog'
import { Field, FieldGroup, FieldLabel } from './ui/field'
import { Input } from './ui/input'
import { Spinner } from './ui/spinner'
import { Textarea } from './ui/textarea'
import { toast } from './ui/toast'
import { UpdateProfileDocument } from '../generated/graphql'
import { uploadMedia } from '../lib/media-upload-client'

export interface EditProfileInitial {
  username?: string
  displayName: string
  bio: string
  location: string
  link: string
  skills: string[]
  avatarMediaId: string | null
  avatarUrl?: string | null
  createdAt?: string
}

const LINK_PATTERN = /^https?:\/\/\S+$/i
const MAX_BIO = 160
const MAX_LOCATION = 100
const MAX_SKILLS = 20
const MAX_SKILL_LENGTH = 30

export default function EditProfileDialog({
  open,
  onOpenChange,
  initial,
  onSaved,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  initial: EditProfileInitial
  onSaved: (member: { displayName: string; bio?: string | null; location?: string | null; link?: string | null; skills?: string[] }) => void
}) {
  const { t, te } = useI18n()
  const [displayName, setDisplayName] = useState(initial.displayName)
  const [bio, setBio] = useState(initial.bio)
  const [location, setLocation] = useState(initial.location)
  const [link, setLink] = useState(initial.link)
  const [skills, setSkills] = useState(initial.skills)
  const [skillInput, setSkillInput] = useState('')
  const [skillError, setSkillError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [pendingAvatar, setPendingAvatar] = useState<File | null>(null)
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null)
  const { busy, run } = useBusy()
  const fileInput = useRef<HTMLInputElement>(null)
  const [updateProfile] = useMutation(UpdateProfileDocument)

  const wasOpen = useRef(open)

  useEffect(() => {
    // Reset the form when the dialog opens — not whenever the page re-renders.
    // The page rebuilds `initial` on every render (and the avatar URL resolves
    // asynchronously), so resetting on identity would wipe the member's edits
    // while they are still typing.
    if (open && !wasOpen.current) {
      setDisplayName(initial.displayName)
      setBio(initial.bio)
      setLocation(initial.location)
      setLink(initial.link)
      setSkills(initial.skills)
      setSkillInput('')
      setSkillError(null)
      setFormError(null)
      setPendingAvatar(null)
      setAvatarPreview(null)
    }
    wasOpen.current = open
  }, [open, initial])

  function addSkill(raw: string) {
    const trimmed = raw.trim()
    if (!trimmed) return
    if (trimmed.length > MAX_SKILL_LENGTH) {
      setSkillError(t('profile.skillLimit'))
      return
    }
    if (skills.length >= MAX_SKILLS) {
      setSkillError(t('profile.skillLimit'))
      return
    }
    if (skills.some((existing) => existing.toLowerCase() === trimmed.toLowerCase())) {
      setSkillInput('')
      return
    }
    setSkills([...skills, trimmed])
    setSkillInput('')
    setSkillError(null)
  }

  function removeSkill(skill: string) {
    setSkills((current) => current.filter((item) => item !== skill))
    setSkillError(null)
  }

  const linkError = link.trim() === '' || LINK_PATTERN.test(link.trim()) ? null : t('profile.linkInvalid')

  async function handleSave(event: React.FormEvent) {
    event.preventDefault()
    setFormError(null)
    const trimmedName = displayName.trim()
    if (!trimmedName || linkError || bio.length > MAX_BIO || location.length > MAX_LOCATION) {
      return
    }

    try {
      await run(async () => {
        let avatarId = initial.avatarMediaId
        if (pendingAvatar) {
          const uploaded = await uploadMedia(pendingAvatar, { onProgress: () => {} })
          avatarId = String(uploaded.id)
        }
        const { data } = await updateProfile({
          variables: {
            displayName: trimmedName,
            bio: bio.trim(),
            location: location.trim(),
            link: link.trim(),
            skills,
            avatarMediaId: avatarId,
          },
        })
        toast.add({ title: t('profile.saved') })
        onSaved(data?.updateProfile ?? { displayName: trimmedName, bio: bio.trim(), location: location.trim(), link: link.trim(), skills })
        onOpenChange(false)
      })
    } catch (error) {
      setFormError(te(error))
    }
  }

  const avatarSrc = avatarPreview ?? initial.avatarUrl ?? undefined
  const canSave = displayName.trim().length > 0 && !linkError && bio.length <= MAX_BIO && location.length <= MAX_LOCATION && !busy

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.stopPropagation()
            onOpenChange(false)
          }
        }}
        className="island-shell flex h-[100dvh] w-full max-w-none flex-col gap-0 overflow-hidden rounded-none border-[var(--line)] bg-[var(--surface-strong)] p-0 sm:h-auto sm:max-h-[92dvh] sm:max-w-lg sm:rounded-xl"
      >
        <DialogHeader className="border-b border-[var(--line)] px-5 py-4">
          <DialogTitle>{t('profile.editTitle')}</DialogTitle>
          <DialogDescription className="sr-only">{t('profile.editTitle')}</DialogDescription>
        </DialogHeader>

        <form onSubmit={(event) => void handleSave(event)} className="flex min-h-0 flex-1 flex-col">
          <fieldset disabled={busy} className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
            <FieldGroup>
              <div className="flex items-center gap-4">
                <Avatar className="h-20 w-20" aria-label={displayName || t('profile.changePhoto')}>
                  {avatarSrc && <AvatarImage src={avatarSrc} alt="" />}
                  <AvatarFallback name={displayName || 'Member'} seed={initial.username} />
                </Avatar>
                <div className="flex flex-col gap-1">
                  <Button type="button" variant="outline" size="sm" disabled={busy}
                    onClick={() => fileInput.current?.click()}>
                    <Camera className="h-4 w-4" aria-hidden="true" />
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

              <Field data-invalid={displayName.trim().length === 0 || undefined}>
                <FieldLabel htmlFor="edit-display-name">{t('profile.displayName')}</FieldLabel>
                <Input
                  id="edit-display-name"
                  autoFocus
                  value={displayName}
                  maxLength={80}
                  onChange={(event) => setDisplayName(event.target.value)}
                  required
                />
              </Field>

              <Field>
                <div className="flex items-center justify-between">
                  <FieldLabel htmlFor="edit-bio">{t('profile.bio')}</FieldLabel>
                  <span id="edit-bio-count" className="text-xs tabular-nums text-[var(--sea-ink-soft)]">
                    {bio.length}/{MAX_BIO}
                  </span>
                </div>
                <Textarea
                  id="edit-bio"
                  aria-describedby="edit-bio-count"
                  value={bio}
                  rows={3}
                  maxLength={MAX_BIO}
                  onChange={(event) => setBio(event.target.value)}
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="edit-location">{t('profile.locationLabel')}</FieldLabel>
                <Input
                  id="edit-location"
                  value={location}
                  maxLength={MAX_LOCATION}
                  placeholder={t('profile.locationPlaceholder')}
                  onChange={(event) => setLocation(event.target.value)}
                />
              </Field>

              <Field data-invalid={linkError ? true : undefined}>
                <FieldLabel htmlFor="edit-link">{t('profile.linkLabel')}</FieldLabel>
                <Input
                  id="edit-link"
                  type="url"
                  value={link}
                  placeholder={t('profile.linkPlaceholder')}
                  onChange={(event) => setLink(event.target.value)}
                />
                {linkError && (
                  <p className="m-0 text-sm text-destructive" role="alert">{linkError}</p>
                )}
              </Field>

              <Field>
                <div className="flex items-center justify-between">
                  <FieldLabel htmlFor="edit-skill">{t('profile.skills')}</FieldLabel>
                  <span id="edit-skills-count" className="text-xs tabular-nums text-[var(--sea-ink-soft)]">
                    {skills.length}/{MAX_SKILLS}
                  </span>
                </div>
                <Input
                  id="edit-skill"
                  value={skillInput}
                  placeholder={t('profile.skillsHint')}
                  onChange={(event) => setSkillInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ',') {
                      event.preventDefault()
                      addSkill(skillInput)
                    }
                  }}
                  onBlur={() => addSkill(skillInput)}
                  aria-label={t('profile.addSkill')}
                  aria-describedby="edit-skills-count"
                />
                {skillError && <p className="m-0 text-sm text-destructive" role="alert">{skillError}</p>}
                <div className="flex flex-wrap gap-2">
                  {skills.map((skill) => (
                    <Badge key={skill} variant="secondary" className="gap-1 pr-1">
                      {skill}
                      <button
                        type="button"
                        aria-label={t('profile.removeSkill', { skill })}
                        onClick={() => removeSkill(skill)}
                        className="rounded-full p-0.5 hover:bg-[var(--brand-light)]/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--lagoon)]"
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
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
          </fieldset>

          <div className="flex items-center justify-end gap-2 border-t border-[var(--line)] px-5 py-4">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              {t('profile.cancel')}
            </Button>
            <Button type="submit" disabled={!canSave}>
              {busy && <Spinner aria-hidden="true" />}
              {busy ? t('profile.saving') : t('profile.save')}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
