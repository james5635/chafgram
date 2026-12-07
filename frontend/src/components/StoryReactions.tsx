import { useEffect, useState } from 'react'
import { useMutation } from '@apollo/client/react'
import { useI18n } from '../i18n'
import type { TranslationKey } from '../i18n'
import { REACTION_OPTIONS } from '../lib/reactions'
import { ReactToStoryDocument, RemoveStoryReactionDocument } from '../generated/graphql'
import type { StoryTrayQuery } from '../generated/graphql'
import { Button } from './ui/button'
import { toast } from './ui/toast'

type StoryItem = StoryTrayQuery['storyTray'][number]['stories'][number]

/** Six quick reactions for a story; tapping the active one removes it. */
export default function StoryReactions({ story }: { story: StoryItem }) {
  const { t } = useI18n()
  const [selected, setSelected] = useState(story.myReaction ?? null)
  const [react] = useMutation(ReactToStoryDocument)
  const [remove] = useMutation(RemoveStoryReactionDocument)

  useEffect(() => {
    setSelected(story.myReaction ?? null)
  }, [story.id, story.myReaction])

  async function choose(type: NonNullable<StoryItem['myReaction']>) {
    const previous = selected
    setSelected(type === previous ? null : type)
    try {
      if (type === previous) {
        await remove({ variables: { id: story.id } })
      } else {
        await react({ variables: { id: story.id, type } })
      }
    } catch {
      setSelected(previous)
      toast.add({ title: t('stories.reactionFailed') })
    }
  }

  return (
    <div className="flex items-center gap-1" aria-label={t('stories.reactions')}>
      {REACTION_OPTIONS.map(({ type, icon: Icon }) => (
        <Button
          key={type}
          variant="ghost"
          size="icon-sm"
          aria-pressed={selected === type}
          aria-label={t(`watch.reaction.${type}` as TranslationKey)}
          onClick={() => void choose(type)}
          className="text-white hover:bg-white/10 hover:text-white aria-pressed:bg-white/20"
        >
          <Icon aria-hidden="true" />
        </Button>
      ))}
    </div>
  )
}
