import { useEffect, useState } from 'react'
import { useQuery } from '@apollo/client/react'
import { X } from 'lucide-react'
import { useI18n } from '../i18n'
import { SearchMembersDocument } from '../generated/graphql'
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar'
import { Badge } from './ui/badge'
import { Button } from './ui/button'
import { Checkbox } from './ui/checkbox'
import { Input } from './ui/input'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from './ui/sheet'
import { Skeleton } from './ui/skeleton'

export interface AudienceMember {
  id: string
  username: string
  displayName: string
}

export const AUDIENCE_MAX = 100

/** Multi-select of specific members for a CUSTOM story audience. */
export default function StoryAudiencePickerSheet({
  open,
  onOpenChange,
  selected,
  onSelectedChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  selected: AudienceMember[]
  onSelectedChange: (members: AudienceMember[]) => void
}) {
  const { t } = useI18n()
  const [query, setQuery] = useState('')
  const [debounced, setDebounced] = useState('')

  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(query.trim()), 250)
    return () => window.clearTimeout(id)
  }, [query])

  const { data, loading } = useQuery(SearchMembersDocument, {
    variables: { query: debounced, first: 20 },
    skip: !open || debounced.length === 0,
  })

  const selectedIds = new Set(selected.map((member) => member.id))
  const results = data?.searchMembers ?? []
  const full = selected.length >= AUDIENCE_MAX

  function toggle(member: AudienceMember, checked: boolean) {
    if (!checked) {
      onSelectedChange(selected.filter((item) => item.id !== member.id))
      return
    }
    if (full || selectedIds.has(member.id)) return
    onSelectedChange([...selected, { id: member.id, username: member.username, displayName: member.displayName }])
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="mx-auto flex max-h-[80vh] w-full max-w-md flex-col rounded-t-xl">
        <SheetHeader>
          <SheetTitle>{t('stories.audiencePicker.title')}</SheetTitle>
          <SheetDescription>{t('stories.audiencePicker.limit', { max: AUDIENCE_MAX })}</SheetDescription>
        </SheetHeader>

        <div className="flex min-h-0 flex-1 flex-col gap-3 p-4">
          <Input
            aria-label={t('closeFriends.search')}
            placeholder={t('closeFriends.search')}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />

          {selected.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {selected.map((member) => (
                <Badge key={member.id} variant="secondary" className="gap-1">
                  {member.displayName}
                  <Button
                    type="button"
                    size="icon-xs"
                    variant="ghost"
                    className="size-4 p-0"
                    aria-label={t('closeFriends.remove', { name: member.displayName })}
                    onClick={() => toggle(member, false)}
                  >
                    <X aria-hidden="true" />
                  </Button>
                </Badge>
              ))}
            </div>
          )}

          {loading && <Skeleton className="h-10 w-full" />}
          {!loading && debounced.length > 0 && results.length === 0 && (
            <p className="m-0 text-sm text-[var(--sea-ink-soft)]">{t('closeFriends.noResults')}</p>
          )}

          <ul className="m-0 flex min-h-0 flex-1 list-none flex-col gap-1 overflow-y-auto p-0">
            {results.map((member) => (
              <li key={member.id} className="flex items-center gap-2">
                <Checkbox
                  id={`audience-${member.id}`}
                  checked={selectedIds.has(member.id)}
                  disabled={!selectedIds.has(member.id) && full}
                  onCheckedChange={(checked) => toggle(member, checked === true)}
                />
                <label htmlFor={`audience-${member.id}`} className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
                  <Avatar className="size-8" aria-hidden="true">
                    {member.avatarUrl && <AvatarImage src={member.avatarUrl} alt="" />}
                    <AvatarFallback name={member.displayName} seed={member.username} />
                  </Avatar>
                  <span className="truncate text-sm text-[var(--sea-ink)]">{member.displayName}</span>
                </label>
              </li>
            ))}
          </ul>

          <Button type="button" className="self-end" onClick={() => onOpenChange(false)}>
            {t('stories.audiencePicker.done')}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
