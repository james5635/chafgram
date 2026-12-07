import { useEffect, useState } from 'react'
import { useQuery } from '@apollo/client/react'
import { useI18n } from '../i18n'
import type { StoryEditor } from '../hooks/useStoryEditor'
import { SearchMembersDocument } from '../generated/graphql'
import { Button } from './ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from './ui/dialog'
import { Input } from './ui/input'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from './ui/sheet'
import { Skeleton } from './ui/skeleton'

/** Adds location, mention and hashtag stickers to the editor document. */
export default function StoryStickerMenu({ editor }: { editor: StoryEditor }) {
  const { t } = useI18n()
  const [dialog, setDialog] = useState<'location' | 'hashtag' | null>(null)
  const [label, setLabel] = useState('')
  const [mentionOpen, setMentionOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [debounced, setDebounced] = useState('')

  const { data, loading } = useQuery(SearchMembersDocument, {
    variables: { query: debounced, first: 20 },
    skip: !mentionOpen || debounced.length === 0,
  })

  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(query.trim()), 250)
    return () => window.clearTimeout(id)
  }, [query])

  function openDialog(kind: 'location' | 'hashtag') {
    setLabel('')
    setDialog(kind)
  }

  function addLabel() {
    if (dialog === 'location') editor.addLocation(label)
    if (dialog === 'hashtag') editor.addHashtag(label)
    setDialog(null)
  }

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" onClick={() => openDialog('location')}>
          {t('stories.editor.location')}
        </Button>
        <Button type="button" variant="outline" onClick={() => setMentionOpen(true)}>
          {t('stories.editor.mention')}
        </Button>
        <Button type="button" variant="outline" onClick={() => openDialog('hashtag')}>
          {t('stories.editor.hashtag')}
        </Button>
      </div>

      <Dialog open={dialog !== null} onOpenChange={(open) => { if (!open) setDialog(null) }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>
              {dialog === 'location' ? t('stories.editor.location') : t('stories.editor.hashtag')}
            </DialogTitle>
          </DialogHeader>
          <Input
            aria-label={dialog === 'location' ? t('stories.editor.locationName') : t('stories.editor.hashtagName')}
            value={label}
            onChange={(event) => setLabel(event.target.value)}
            onKeyDown={(event) => { if (event.key === 'Enter') addLabel() }}
          />
          <DialogFooter>
            <Button type="button" onClick={addLabel} disabled={!label.trim()}>
              {t('stories.editor.addSticker')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Sheet open={mentionOpen} onOpenChange={setMentionOpen}>
        <SheetContent side="bottom" className="mx-auto w-full max-w-md rounded-t-xl">
          <SheetHeader>
            <SheetTitle>{t('stories.editor.mention')}</SheetTitle>
            <SheetDescription className="sr-only">{t('stories.editor.mention')}</SheetDescription>
          </SheetHeader>
          <div className="flex flex-col gap-3 p-4">
            <Input
              aria-label={t('stories.editor.searchMembers')}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            {loading && <Skeleton className="h-10 w-full" />}
            <ul className="m-0 flex list-none flex-col gap-1 p-0">
              {(data?.searchMembers ?? []).map((member) => (
                <li key={member.id}>
                  <Button
                    type="button"
                    variant="ghost"
                    className="w-full justify-start"
                    onClick={() => {
                      editor.addMention(member)
                      setMentionOpen(false)
                    }}
                  >
                    {member.displayName}
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        </SheetContent>
      </Sheet>
    </>
  )
}
