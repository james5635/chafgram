import { Link } from '@tanstack/react-router'
import { useI18n } from '../i18n'
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar'

export interface SharedPostData {
  id: string
  body: string | null
  author: {
    username: string
    displayName: string
    avatarUrl?: string | null
  }
}

/** A shared post inside a DM bubble; degrades to plain text when unavailable. */
export default function PostShareCard({ post }: { post?: SharedPostData | null }) {
  const { t } = useI18n()

  if (!post) {
    return <p className="m-0 text-sm text-[var(--sea-ink-soft)]">{t('share.unavailable')}</p>
  }

  return (
    <Link
      to="/post/$postId"
      params={{ postId: post.id }}
      className="flex flex-col gap-2 rounded-lg border border-[var(--line)] bg-[var(--surface)] p-3 no-underline"
    >
      <span className="flex items-center gap-2">
        <Avatar className="size-6" aria-label={post.author.displayName}>
          {post.author.avatarUrl && <AvatarImage src={post.author.avatarUrl} alt={post.author.displayName} />}
          <AvatarFallback name={post.author.displayName} seed={post.author.username} />
        </Avatar>
        <span className="text-xs font-semibold text-[var(--sea-ink)]">{post.author.displayName}</span>
      </span>
      {post.body && <span className="line-clamp-3 text-sm text-[var(--sea-ink)]">{post.body}</span>}
      <span className="text-xs font-semibold text-[var(--lagoon-deep)]">{t('share.viewPost')}</span>
    </Link>
  )
}
