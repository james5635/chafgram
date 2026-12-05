import { useState } from 'react'
import { useMutation, useQuery } from '@apollo/client/react'
import { SendHorizonal } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import {
  CreateCommentDocument,
  PostCommentsDocument,
} from '@/generated/graphql'
import type { PostCommentsQuery } from '@/generated/graphql'
import { useI18n } from '../../i18n'
import { formatCreatedAt } from '../../lib/post-mappers'

type ThreadComment = PostCommentsQuery['postComments'][number]

export interface WatchCommentsSheetProps {
  postId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}

/**
 * Comments drawer for a watch slide. Same thread contract as PostCard:
 * PostComments (oldest-first, 50) + optimistic CreateComment that also bumps
 * the normalized Post's commentCount.
 */
export default function WatchCommentsSheet({ postId, open, onOpenChange }: WatchCommentsSheetProps) {
  const { t, language } = useI18n()
  const [commentText, setCommentText] = useState('')
  const [postedComments, setPostedComments] = useState<ThreadComment[]>([])

  const { data: commentsData, loading: commentsLoading } = useQuery(PostCommentsDocument, {
    variables: { postId, first: 50 },
    skip: !open,
  })
  const comments = [...(commentsData?.postComments ?? []), ...postedComments].filter(
    (comment, i, all) => all.findIndex((other) => other.id === comment.id) === i,
  )

  const [createComment, { loading: creating }] = useMutation(CreateCommentDocument, {
    update(cache, { data }) {
      const comment = data?.createComment
      if (!comment) return
      cache.modify({
        id: cache.identify({ __typename: 'Post', id: postId }),
        fields: {
          commentCount(count: number) { return count + 1 },
        },
      })
      cache.updateQuery(
        { query: PostCommentsDocument, variables: { postId, first: 50 } },
        (existing) => {
          if (!existing || existing.postComments.some((c) => c.id === comment.id)) return existing
          return {
            ...existing,
            postComments: [...existing.postComments, comment as ThreadComment],
          }
        },
      )
    },
  })

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    const body = commentText.trim()
    if (!body || creating) return
    const optimisticId = `local-${Date.now()}`
    setPostedComments((current) => [
      ...current,
      {
        __typename: 'Comment',
        id: optimisticId,
        postId,
        parentId: null,
        body,
        createdAt: new Date().toISOString(),
        reactionCount: 0,
        myReaction: null,
        author: { __typename: 'Member', id: 'me', username: 'me', displayName: 'You', avatarUrl: null },
      } as ThreadComment,
    ])
    try {
      const { data } = await createComment({ variables: { postId, body } })
      const created = data?.createComment
      if (created) {
        setPostedComments((current) =>
          current.map((comment) =>
            comment.id === optimisticId
              ? { ...comment, id: created.id, body: created.body, createdAt: created.createdAt }
              : comment,
          ),
        )
      } else {
        setPostedComments((current) => current.filter((comment) => comment.id !== optimisticId))
      }
      setCommentText('')
    } catch {
      setPostedComments((current) => current.filter((comment) => comment.id !== optimisticId))
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="watch-theater h-[70dvh] rounded-t-2xl border-[var(--line)] bg-[var(--bg-base)] text-[var(--sea-ink)] sm:inset-x-auto sm:right-0 sm:top-0 sm:h-full sm:w-[420px] sm:rounded-none sm:border-l"
      >
        <SheetHeader>
          <SheetTitle className="text-[var(--sea-ink)]">{t('post.comments')}</SheetTitle>
          <SheetDescription className="sr-only">{t('watch.comments')}</SheetDescription>
        </SheetHeader>
        <div className="flex min-h-0 flex-1 flex-col gap-3 px-4 pb-4">
          <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto" aria-busy={commentsLoading}>
            {commentsLoading && !commentsData && [0, 1, 2].map((n) => <Skeleton key={n} className="h-14 rounded-xl" />)}
            {!commentsLoading && comments.length === 0 && (
              <p className="text-sm text-[var(--sea-ink-soft)]">{t('post.noComments')}</p>
            )}
            {comments.map((comment) => (
              <div key={comment.id} className="flex gap-3">
                <Avatar className="size-8 shrink-0">
                  {comment.author.avatarUrl && <AvatarImage src={comment.author.avatarUrl} alt={comment.author.displayName} />}
                  <AvatarFallback name={comment.author.displayName} seed={comment.author.username} />
                </Avatar>
                <div className="min-w-0">
                  <p className="m-0 text-sm">
                    <span className="font-semibold text-[var(--sea-ink)]">{comment.author.displayName}</span>{' '}
                    <span className="text-xs text-[var(--sea-ink-soft)]">{formatCreatedAt(comment.createdAt, language)}</span>
                  </p>
                  <p className="m-0 whitespace-pre-wrap break-words text-sm text-[var(--sea-ink)]">{comment.body}</p>
                </div>
              </div>
            ))}
          </div>
          <form onSubmit={(event) => void submit(event)} className="flex items-center gap-2">
            <Input
              value={commentText}
              onChange={(event) => setCommentText(event.target.value)}
              placeholder={t('post.writeComment')}
              aria-label={t('post.writeComment')}
              className="flex-1 border-[var(--line)] bg-[var(--surface)] text-[var(--sea-ink)]"
            />
            <Button
              type="submit"
              size="icon"
              aria-label={t('post.postComment')}
              disabled={!commentText.trim() || creating}
              className="rounded-full bg-[var(--brand)] text-white"
            >
              <SendHorizonal aria-hidden="true" />
            </Button>
          </form>
        </div>
      </SheetContent>
    </Sheet>
  )
}
