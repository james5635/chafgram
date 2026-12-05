import { Link } from '@tanstack/react-router'
import {
  Angry,
  Bookmark,
  Frown,
  Heart,
  Laugh,
  MessageSquare,
  MoreVertical,
  Share2,
  Smile,
  ThumbsUp,
  Volume2,
  VolumeX,
  Flag,
  Link2,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import FollowButton from '../FollowButton'
import { useI18n } from '../../i18n'
import type { TranslationKey } from '../../i18n'
import type { ReactionType } from '@/generated/types'
import type { WatchPost } from './WatchFeed'

const REACTIONS: { type: ReactionType; icon: LucideIcon }[] = [
  { type: 'LIKE', icon: ThumbsUp },
  { type: 'LOVE', icon: Heart },
  { type: 'HAHA', icon: Laugh },
  { type: 'WOW', icon: Smile },
  { type: 'SAD', icon: Frown },
  { type: 'ANGRY', icon: Angry },
]

export interface WatchReaction {
  count: number
  myReaction: ReactionType | null
}

export interface WatchActionsProps {
  post: WatchPost
  muted: boolean
  onToggleMute: () => void
  reaction: WatchReaction
  onReact: (type: ReactionType) => void
  pickerOpen: boolean
  onPickerOpenChange: (open: boolean) => void
  onOpenComments: () => void
  onShare: () => void
  saved: boolean
  onToggleSave: () => void
  menuOpen: boolean
  onMenuOpenChange: (open: boolean) => void
  onReport: () => void
}

/**
 * Right-side action rail of a watch slide: author + follow, reactions (6-type
 * picker), comments, share, more menu (save / copy link / report), mute toggle.
 * All mutations live in the slide; this component is presentational.
 */
export default function WatchActions({
  post,
  muted,
  onToggleMute,
  reaction,
  onReact,
  pickerOpen,
  onPickerOpenChange,
  onOpenComments,
  onShare,
  saved,
  onToggleSave,
  menuOpen,
  onMenuOpenChange,
  onReport,
}: WatchActionsProps) {
  const { t } = useI18n()
  const author = post.author
  const suspended = author.status !== 'ACTIVE'
  const CurrentReactionIcon =
    REACTIONS.find((reactionOption) => reactionOption.type === reaction.myReaction)?.icon ?? Heart

  return (
    <div className="absolute bottom-24 right-2 z-10 flex flex-col items-center gap-4 sm:bottom-28 sm:right-3">
      <Link
        to="/profile/$username"
        params={{ username: author.username }}
        aria-label={author.displayName}
        className="block"
      >
        <Avatar className="size-11 border-2 border-white/70 shadow-lg">
          {author.avatarUrl && <AvatarImage src={author.avatarUrl} alt={author.displayName} />}
          <AvatarFallback name={author.displayName} seed={author.username} />
        </Avatar>
      </Link>

      {!suspended && (
        <FollowButton
          userId={author.id}
          name={author.displayName}
          isFollowing={author.isFollowing}
          size="sm"
        />
      )}
      {suspended && (
        <Badge variant="secondary" className="max-w-28 text-center text-[0.65rem] leading-tight">
          {t('watch.authorSuspended')}
        </Badge>
      )}

      {/* Reaction button + 6-type picker */}
      <div className="relative flex flex-col items-center">
        {pickerOpen && (
          <div
            className="absolute bottom-full mb-2 flex gap-1 rounded-full border border-[var(--line)] bg-[var(--surface-strong)] p-1.5 shadow-lg"
            role="group"
            aria-label={t('watch.react')}
          >
            {REACTIONS.map(({ type, icon: Icon }) => (
              <Button
                key={type}
                type="button"
                variant="ghost"
                size="icon"
                aria-label={t(`watch.reaction.${type}` as TranslationKey)}
                aria-pressed={reaction.myReaction === type}
                className={reaction.myReaction === type ? 'text-[var(--lagoon)]' : 'text-white'}
                onClick={() => {
                  onReact(type)
                  onPickerOpenChange(false)
                }}
              >
                <Icon aria-hidden="true" />
              </Button>
            ))}
          </div>
        )}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={t('watch.react')}
          aria-expanded={pickerOpen}
          className={`size-11 rounded-full text-white hover:bg-white/10 ${reaction.myReaction ? 'text-[var(--lagoon)]' : ''}`}
          onClick={() => onPickerOpenChange(!pickerOpen)}
        >
          <CurrentReactionIcon aria-hidden="true" />
        </Button>
        <span className="text-xs font-semibold text-white [text-shadow:0_1px_6px_rgba(0,0,0,0.8)]">{reaction.count}</span>
      </div>

      <div className="flex flex-col items-center">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={t('watch.comments')}
          className="size-11 rounded-full text-white hover:bg-white/10"
          onClick={onOpenComments}
        >
          <MessageSquare aria-hidden="true" />
        </Button>
        <span className="text-xs font-semibold text-white [text-shadow:0_1px_6px_rgba(0,0,0,0.8)]">{post.commentCount}</span>
      </div>

      <div className="flex flex-col items-center">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={t('watch.share')}
          className="size-11 rounded-full text-white hover:bg-white/10"
          onClick={onShare}
        >
          <Share2 aria-hidden="true" />
        </Button>
      </div>

      <DropdownMenu open={menuOpen} onOpenChange={onMenuOpenChange}>
        <DropdownMenuTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={t('watch.moreOptions')}
              className="size-11 rounded-full text-white hover:bg-white/10"
            >
              <MoreVertical aria-hidden="true" />
            </Button>
          }
        />
        <DropdownMenuContent align="end" className="min-w-44">
          <DropdownMenuItem onClick={onToggleSave}>
            <Bookmark aria-hidden="true" />
            {saved ? t('watch.unsave') : t('watch.save')}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={onShare}>
            <Link2 aria-hidden="true" />
            {t('watch.copyLink')}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={onReport}>
            <Flag aria-hidden="true" />
            {t('watch.report')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={muted ? t('watch.mute') : t('watch.unmute')}
        aria-pressed={muted}
        className="size-11 rounded-full text-white hover:bg-white/10"
        onClick={onToggleMute}
      >
        {muted ? <VolumeX aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
      </Button>
    </div>
  )
}
