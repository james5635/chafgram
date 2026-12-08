import type { FollowingFeedQuery } from '../generated/graphql'
import { en, ja, translate, type Language, type TranslationKey } from '../i18n/dictionaries'
import { palette } from './palette'
import { gradientPlaceholder } from './placeholders'

type FeedPost = FollowingFeedQuery['followingFeed']['posts'][number]

export interface PostCardData {
  id: string
  visibility: FeedPost['visibility']
  author: { name: string; username: string; avatar?: string; initials?: string }
  createdAt: string
  body: string
  media?: { id?: string; url: string; alt: string; kind: 'IMAGE' | 'VIDEO' }[]
  reactions: { count: number; myReaction: FeedPost['myReaction'] }
  comments: number
  shares: number
  edited?: boolean
}

/** Map a backend Post to the presentational shape PostCard expects. */
export function toPostCardData(post: FeedPost, language: Language = 'en'): PostCardData {
  const type = post.type
  const initials = post.author.displayName
    .split(' ')
    .map((part) => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)

  return {
    id: post.id,
    visibility: post.visibility,
    author: {
      name: post.author.displayName,
      username: post.author.username,
      initials: initials || post.author.username.slice(0, 2).toUpperCase(),
      avatar: post.author.avatarUrl ?? undefined,
    },
    createdAt: formatCreatedAt(post.createdAt, language),
    body: post.body ?? '',
    media: mediaFor(type, post.mediaIds, post.mediaUrls, post.body, language),
    reactions: { count: post.reactionCount, myReaction: post.myReaction },
    comments: post.commentCount,
    shares: 0,
    edited: Boolean(post.editedAt),
  }
}

/**
 * Attachments use the backend-issued short-lived signed URLs from GraphQL:
 * the browser loads them through the BFF's `/api/media/:id` route, so the
 * backend URL stays private and no bearer header is needed on <img>/<video>.
 * A post without an image still gets a generated placeholder so the card
 * keeps its shape. The media id travels with the item so PostCard can ask the
 * BFF to re-sign once if a URL has expired on a long-open page.
 */
function mediaFor(
  type: FeedPost['type'],
  mediaIds: string[],
  mediaUrls: string[],
  body: string | null,
  language: Language,
): PostCardData['media'] {
  if (mediaIds.length > 0 && (type === 'PHOTO' || type === 'VIDEO')) {
    return mediaIds.flatMap((id, index) => {
      const url = mediaUrls[index]
      if (!url) return []
      return [{
        id,
        url,
        alt: localizedAlt(body, type, language),
        kind: type === 'VIDEO' ? 'VIDEO' : 'IMAGE',
      } as const]
    })
  }
  if (type === 'NOTE') return []
  return [
    {
      url: gradientPlaceholder({
        colors: type === 'VIDEO'
          ? [palette.tone600, palette.tone500]
          : [palette.accent400, palette.accent200],
      }),
      alt: localizedAlt(null, type, language),
      kind: 'IMAGE',
    },
  ]
}

/** Coarse relative time — enough for a mock-free feed label. */
export function formatCreatedAt(iso: string, language: Language = 'en'): string {
  const dictionary = language === 'ja' ? ja : en
  const timestamp = Date.parse(iso)
  if (Number.isNaN(timestamp)) return iso
  const seconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000))
  if (seconds < 60) return translate(dictionary, 'post.justNow')
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return translate(dictionary, 'post.minutesAgo', { n: minutes })
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return translate(dictionary, 'post.hoursAgo', { n: hours })
  const days = Math.floor(hours / 24)
  return translate(dictionary, 'post.daysAgo', { n: days })
}

function localizedAlt(body: string | null, type: FeedPost['type'], language: Language): string {
  const dictionary = language === 'ja' ? ja : en
  if (body?.trim()) {
    return translate(dictionary, type === 'VIDEO' ? 'post.videoAlt' : 'post.imageAlt', { body })
  }
  const key = (type === 'VIDEO' ? 'post.video' : type === 'PHOTO' ? 'post.image' : 'post.note') as TranslationKey
  return translate(dictionary, key)
}
