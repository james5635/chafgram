import { Link } from '@tanstack/react-router'
import { useApolloClient, useMutation, useQuery } from '@apollo/client/react'
import { useEffect, useRef, useState } from 'react'
import { Heart, MessageSquare, Share2, Bookmark, MoreHorizontal, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Skeleton } from '@/components/ui/skeleton'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  CreateCommentDocument,
  DeletePostDocument,
  MeDocument,
  PostCommentsDocument,
  ReactToPostDocument,
  UnreactToPostDocument,
} from '@/generated/graphql'
import type { PostCommentsQuery, ReactToPostMutation } from '@/generated/graphql'
import { refreshMediaUrl } from '@/lib/media-server'
import ImageLightbox from './ImageLightbox'
import SharePostSheet from './SharePostSheet'
import { formatCreatedAt } from '../lib/post-mappers'
import { useI18n } from '../i18n'

type ThreadComment = PostCommentsQuery['postComments'][number]

interface PostCardProps {
  post: {
    id: string
    visibility?: string
    author: { name: string; username: string; avatar?: string; initials?: string }
    createdAt: string
    body: string
    media?: { id?: string; url: string; alt: string; kind: 'IMAGE' | 'VIDEO' }[]
    reactions: { count: number; myReaction?: string | null }
    comments: number
    shares: number
    edited?: boolean
  }
}

export default function PostCard({ post }: PostCardProps) {
  const { t, language } = useI18n()
  const postRef = { __typename: 'Post' as const, id: post.id }
  const [reaction, setReaction] = useState(post.reactions)
  const isLiked = reaction.myReaction === 'LIKE'
  const reactionInFlight = useRef(false)
  const commentInFlight = useRef(false)

  useEffect(() => {
    setReaction(post.reactions)
  }, [post.reactions.count, post.reactions.myReaction])

  // reactToPost only upserts/changes a reaction. Removing it is a separate
  // mutation, so the Like button has to choose based on the viewer's reaction.
  const [reactToPost, { loading: reacting }] = useMutation(ReactToPostDocument, {
    // The generated mutation type omits __typename, but Apollo needs it to
    // normalize the optimistic ReactionSummary in the cache.
    optimisticResponse: {
      reactToPost: {
        __typename: 'ReactionSummary',
        count: reaction.count + (reaction.myReaction ? 0 : 1),
        myReaction: 'LIKE',
      },
    } as ReactToPostMutation,
    update(cache, { data }) {
      const result = data?.reactToPost
      if (!result) return
      // Update the normalized Post, so every feed query sees the new count.
      cache.modify({
        id: cache.identify(postRef),
        fields: {
          reactionCount() { return result.count },
          myReaction() { return result.myReaction },
        },
      })
    },
  })
  const [unreactToPost, { loading: unreacting }] = useMutation(UnreactToPostDocument, {
    optimisticResponse: { unreactToPost: true },
    update(cache) {
      cache.modify({
        id: cache.identify(postRef),
        fields: {
          reactionCount(count: number) { return Math.max(0, count - 1) },
          myReaction() { return null },
        },
      })
    },
  })
  const [createComment, { loading: creatingComment }] = useMutation(CreateCommentDocument, {
    update(cache, { data }) {
      const comment = data?.createComment
      if (!comment) return
      cache.modify({
        id: cache.identify(postRef),
        fields: {
          commentCount(count: number) { return count + 1 },
        },
      })
      cache.updateQuery(
        { query: PostCommentsDocument, variables: { postId: post.id, first: 50 } },
        (existing) => {
          if (!existing || existing.postComments.some((c) => c.id === comment.id)) return existing
          const added = {
            __typename: 'Comment',
            id: comment.id,
            parentId: comment.parentId,
            body: comment.body,
            createdAt: comment.createdAt,
            author: comment.author,
          }
          return {
            ...existing,
            postComments: [...existing.postComments, added as (typeof existing.postComments)[number]],
          }
        },
      )
    },
  })
  // Signed media URLs are short-lived. A long-open feed can hit an expiry;
  // ask the BFF to re-sign that one asset exactly once, then swap its src.
  const [refreshedUrls, setRefreshedUrls] = useState<Record<number, string>>({})
  const refreshedOnce = useRef<Set<number>>(new Set())

  useEffect(() => {
    refreshedOnce.current.clear()
    setRefreshedUrls({})
  }, [post.id, post.media?.[0]?.url])

  const handleMediaError = async (index: number) => {
    const media = post.media?.[index]
    if (!media?.id || refreshedOnce.current.has(index)) return
    refreshedOnce.current.add(index)
    try {
      const fresh = await refreshMediaUrl({ data: { mediaId: media.id } })
      setRefreshedUrls((current) => ({ ...current, [index]: fresh.url }))
    } catch (error) {
      console.error('Failed to refresh media URL:', error)
    }
  }

  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)
  const lightboxEntries = (post.media ?? [])
    .map((media, index) => ({ media, index }))
    .filter(({ media }) => media.kind === 'IMAGE')
  const lightboxImages = lightboxEntries.map(({ media, index }) => ({
    url: refreshedUrls[index] ?? media.url,
    alt: media.alt,
  }))

  const [showComments, setShowComments] = useState(false)
  const [showCommentInput, setShowCommentInput] = useState(false)
  const [commentText, setCommentText] = useState('')
  const [postedComments, setPostedComments] = useState<ThreadComment[]>([])
  const [replyingTo, setReplyingTo] = useState<string | null>(null)
  const [replyText, setReplyText] = useState('')
  const [collapsedReplies, setCollapsedReplies] = useState<Set<string>>(new Set())
  const [shareOpen, setShareOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleted, setDeleted] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState(false)
  const apollo = useApolloClient()
  const { data: meData } = useQuery(MeDocument)
  const me = meData?.me
  const canDelete = !!me && (me.username === post.author.username || me.role === 'admin')
  const [deletePost] = useMutation(DeletePostDocument)
  const { data: commentsData, loading: commentsLoading } = useQuery(PostCommentsDocument, {
    variables: { postId: post.id, first: 50 },
    skip: deleted || !showComments,
  })
  // Keep just-posted comments in local state as well as the cache: the cache
  // write can race the in-flight PostComments query and be overwritten by its
  // older result, which would make the new comment disappear from the thread.
  const comments = [...(commentsData?.postComments ?? []), ...postedComments].filter(
    (comment, index, all) => all.findIndex((other) => other.id === comment.id) === index,
  )
  const topLevelComments = comments.filter((comment) => !comment.parentId)
  const repliesFor = (id: string) => comments.filter((comment) => comment.parentId === id)
  const toggleReplies = (id: string) =>
    setCollapsedReplies((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const handleLike = async () => {
    if (reactionInFlight.current) return
    reactionInFlight.current = true
    const previous = reaction
    const next = isLiked
      ? { count: Math.max(0, reaction.count - 1), myReaction: null }
      : { count: reaction.count + (reaction.myReaction ? 0 : 1), myReaction: 'LIKE' }
    setReaction(next)
    try {
      if (isLiked) {
        await unreactToPost({ variables: { id: post.id } })
      } else {
        await reactToPost({ variables: { id: post.id, type: 'LIKE' } })
      }
    } catch (error) {
      setReaction(previous)
      console.error('Failed to update reaction:', error)
    } finally {
      reactionInFlight.current = false
    }
  }

  async function submitComment(bodyText: string, parentId: string | null): Promise<boolean> {
    if (!bodyText.trim() || commentInFlight.current) return false
    commentInFlight.current = true
    const body = bodyText.trim()
    const optimisticId = `local-${Date.now()}`
    setPostedComments((current) => [
      ...current,
      {
        id: optimisticId,
        parentId,
        body,
        createdAt: new Date().toISOString(),
        author: { id: 'me', username: 'me', displayName: 'You', avatarUrl: null },
      },
    ])
    try {
      const variables = parentId
        ? { postId: post.id, parentId, body }
        : { postId: post.id, body }
      const { data } = await createComment({ variables })
      const created = data?.createComment
      if (created) {
        setPostedComments((current) => current.map((comment) =>
          comment.id === optimisticId
            ? {
                id: created.id,
                parentId: created.parentId ?? parentId,
                body: created.body,
                createdAt: created.createdAt,
                author: {
                  id: created.author.id,
                  username: created.author.username,
                  displayName: created.author.displayName,
                  avatarUrl: created.author.avatarUrl ?? null,
                },
              }
            : comment,
        ))
      } else {
        setPostedComments((current) => current.filter((comment) => comment.id !== optimisticId))
        return false
      }
      return true
    } catch (error) {
      setPostedComments((current) => current.filter((comment) => comment.id !== optimisticId))
      console.error('Failed to create comment:', error)
      return false
    } finally {
      commentInFlight.current = false
    }
  }

  async function handleCommentSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (await submitComment(commentText, null)) {
      setCommentText('')
      setShowCommentInput(false)
    }
  }

  async function handleReplySubmit(parentId: string) {
    if (await submitComment(replyText, parentId)) {
      setReplyingTo(null)
      setReplyText('')
    }
  }

  async function confirmDelete() {
    setDeleting(true)
    setDeleteError(false)
    setDeleted(true)
    setDeleteOpen(false)
    try {
      await deletePost({ variables: { id: post.id } })
      apollo.cache.evict({ id: apollo.cache.identify({ __typename: 'Post', id: post.id }) })
      apollo.cache.gc()
    } catch (error) {
      setDeleted(false)
      setDeleteError(true)
      console.error('Failed to delete post:', error)
    } finally {
      setDeleting(false)
    }
  }

  const renderComment = (comment: ThreadComment) => (
    <div className="flex gap-2">
      <Avatar size="sm" aria-label={comment.author.displayName}>
        {comment.author.avatarUrl && (
          <AvatarImage src={comment.author.avatarUrl} alt={comment.author.displayName} />
        )}
        <AvatarFallback name={comment.author.displayName} seed={comment.author.username} />
      </Avatar>
      <div className="min-w-0">
        <p className="m-0 text-xs font-semibold text-[var(--sea-ink)]">
          {comment.author.displayName}
          <span className="ml-2 font-normal text-[var(--sea-ink-soft)]">
            {formatCreatedAt(comment.createdAt, language)}
          </span>
        </p>
        <p className="m-0 text-sm leading-6 text-[var(--sea-ink)]">{comment.body}</p>
      </div>
    </div>
  )

  if (deleted) {
    return (
      <Card className="island-shell rise-in rounded-xl p-5">
        <p className="m-0 text-sm text-[var(--sea-ink-soft)]">{t('post.deleted')}</p>
      </Card>
    )
  }

  return (
    <Card className="rise-in overflow-hidden border border-[var(--line)] bg-white shadow-sm" style={{ animationDelay: '80ms' }}>
      <div className="flex gap-3 p-4 sm:p-5">
        <div className="flex-shrink-0">
          <Link to="/profile/$username" params={{ username: post.author.username }} className="flex items-center gap-3">
            <Avatar className="h-8 w-8" aria-label={post.author.name}>
              {post.author.avatar && <AvatarImage src={post.author.avatar} alt={post.author.name} />}
              <AvatarFallback name={post.author.name} seed={post.author.username} />
            </Avatar>
            <div className="flex flex-col leading-none">
              <span className="text-sm font-semibold text-[var(--sea-ink)] block">{post.author.name}</span>
              <span className="text-[0.75rem] text-[var(--sea-ink-soft)] block">{post.createdAt} · {t(post.visibility === 'PRIVATE' ? 'post.visibility.private' : 'post.visibility.public')}</span>
            </div>
          </Link>
        </div>

        {canDelete && (
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button variant="ghost" size="icon" className="ml-auto text-[var(--sea-ink-soft)]" aria-label={t('post.moreOptions')}>
                  <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                </Button>
              }
            />
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="w-full justify-start gap-2 text-destructive"
                    onClick={() => setDeleteOpen(true)}
                  >
                    <Trash2 aria-hidden="true" />
                    {t('post.delete')}
                  </Button>
                }
              />
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      {deleteError && (
        <Alert variant="destructive" className="mx-4 my-2">
          <AlertDescription>{t('post.deleteFailed')}</AlertDescription>
        </Alert>
      )}

      {post.body && (
        <div className="px-4 sm:px-5 pt-1 sm:pt-0 pb-3">
          <p className="m-0 text-base text-[var(--sea-ink)] leading-7">{post.body}</p>
        </div>
      )}

      {post.media && post.media.length > 0 && (
        <div className="px-4 sm:px-5 pb-5 sm:pb-0">
          {post.media[0].kind === 'VIDEO' ? (
            <div className="aspect-video rounded-lg overflow-hidden border border-[var(--line)] bg-[color-mix(in_oklab,var(--surface-strong)70%,white_30%)]">
              <video
                src={refreshedUrls[0] ?? post.media[0].url}
                aria-label={post.media[0].alt}
                className="h-full w-full object-cover"
                controls
                preload="metadata"
                playsInline
                onError={() => void handleMediaError(0)}
              />
            </div>
          ) : post.media.length === 1 ? (
            <div className="aspect-video rounded-lg overflow-hidden border border-[var(--line)] bg-[color-mix(in_oklab,var(--surface-strong)70%,white_30%)]">
              <Button
                type="button"
                variant="ghost"
                aria-label={`Preview ${post.media[0].alt}`}
                onClick={() => setLightboxIndex(0)}
                className="block h-full w-full rounded-none p-0"
              >
                <img
                  src={refreshedUrls[0] ?? post.media[0].url}
                  alt={post.media[0].alt}
                  className="h-full w-full object-cover"
                  loading="lazy"
                  decoding="async"
                  onError={() => void handleMediaError(0)}
                />
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-1 overflow-hidden rounded-lg border border-[var(--line)] bg-[color-mix(in_oklab,var(--surface-strong)70%,white_30%)]">
              {post.media.map((media, index) => (
                <div key={media.id ?? index} className="aspect-square overflow-hidden">
                  <Button
                    type="button"
                    variant="ghost"
                    aria-label={t('post.preview', { name: media.alt })}
                    onClick={() =>
                      setLightboxIndex(
                        lightboxEntries.findIndex(({ index: source }) => source === index),
                      )
                    }
                    className="block h-full w-full rounded-none p-0"
                  >
                    <img
                      src={refreshedUrls[index] ?? media.url}
                      alt={media.alt}
                      className="h-full w-full object-cover"
                      loading="lazy"
                      decoding="async"
                      onError={() => void handleMediaError(index)}
                    />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="px-4 sm:px-5 pt-4 pb-5 sm:pt-0 border-t border-[var(--line)]">
        <div className="flex items-baseline justify-between gap-4 sm:gap-6 mb-3">
          <div className="flex items-center gap-1 text-sm font-semibold text-[var(--sea-ink)]">
            <Heart className="h-4 w-4" aria-hidden="true" />
            <span className="ml-1">{reaction.count}</span>
          </div>
          <div className="flex items-center gap-4 sm:gap-6">
            <span className="text-[var(--sea-ink-soft)] text-sm">{t('post.commentsCount', { n: post.comments })}</span>
            <span className="text-[var(--sea-ink-soft)] text-sm">{t('post.sharesCount', { n: post.shares })}</span>
          </div>
        </div>
  
        <div className="flex items-center gap-5 sm:gap-8 pt-2">
          <Button
            variant="ghost"
            size="sm"
            className={`gap-1.5 text-sm font-medium transition hover:text-[var(--brand-dark)] ${isLiked ? 'text-[var(--brand-dark)]' : 'text-[var(--sea-ink-soft)]'}`}
            onClick={handleLike}
            aria-label={isLiked ? t('post.unlike') : t('post.like')}
            aria-pressed={isLiked}
            disabled={reacting || unreacting}
          >
            <Heart className="h-4 w-4" aria-hidden="true" />
            {isLiked ? t('post.unlike') : t('post.like')}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="gap-1.5 text-sm font-medium text-[var(--sea-ink-soft)] transition hover:text-[var(--brand-dark)]"
            onClick={() => {
              setShowComments(true)
              setShowCommentInput(true)
            }}
            aria-label={t('post.comment')}
          >
            <MessageSquare className="h-4 w-4" aria-hidden="true" />
            Comment
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="gap-1.5 text-sm font-medium text-[var(--sea-ink-soft)] transition hover:text-[var(--brand-dark)]"
            aria-label={t('post.share')}
            onClick={() => setShareOpen(true)}
          >
            <Share2 className="h-4 w-4" aria-hidden="true" />
            Share
          </Button>
          <Button variant="ghost" size="icon" className="ml-auto text-[var(--sea-ink-soft)]" aria-label={t('post.save')}>
            <Bookmark className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
  
        {showComments && (
          <div className="mt-4 border-t border-[var(--line)] pt-4" aria-label={t('post.comments')}>
            {commentsLoading && comments.length === 0 && (
              <div role="status" aria-label={t('post.loadingComments')} aria-busy="true" className="space-y-3">
                <Skeleton aria-hidden="true" className="h-4 w-2/3 rounded" />
                <Skeleton aria-hidden="true" className="h-4 w-1/2 rounded" />
              </div>
            )}
            {!commentsLoading && comments.length === 0 && (
              <p className="m-0 text-sm text-[var(--sea-ink-soft)]">{t('post.noComments')}</p>
            )}
            <ul className="m-0 list-none space-y-3 p-0">
              {topLevelComments.map((comment) => {
                const replies = repliesFor(comment.id)
                const collapsed = collapsedReplies.has(comment.id)
                return (
                  <li key={comment.id} className="space-y-2">
                    {renderComment(comment)}

                    <div className="flex items-center gap-2 pl-10">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-xs font-semibold text-[var(--sea-ink-soft)]"
                        aria-label={t('post.replyTo', { name: comment.author.displayName })}
                        onClick={() => {
                          setReplyingTo(comment.id)
                          setReplyText(`@${comment.author.username} `)
                        }}
                      >
                        {t('post.reply')}
                      </Button>
                      {replies.length > 0 && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-xs font-semibold text-[var(--sea-ink-soft)]"
                          aria-expanded={!collapsed}
                          onClick={() => toggleReplies(comment.id)}
                        >
                          {replies.length === 1 ? t('post.oneReply') : t('post.replies', { n: replies.length })}
                        </Button>
                      )}
                    </div>

                    {replyingTo === comment.id && (
                      <form
                        onSubmit={(event) => {
                          event.preventDefault()
                          void handleReplySubmit(comment.id)
                        }}
                        className="ml-12 flex gap-2"
                      >
                        <Input
                          value={replyText}
                          onChange={(event) => setReplyText(event.target.value)}
                          placeholder={t('post.replyPlaceholder')}
                          autoFocus
                          disabled={creatingComment}
                          className="flex-1"
                        />
                        <Button
                          type="submit"
                          size="sm"
                          aria-label={t('post.sendReply')}
                          disabled={creatingComment || !replyText.trim()}
                        >
                          {t('post.reply')}
                        </Button>
                      </form>
                    )}

                    {!collapsed && replies.length > 0 && (
                      <ul data-testid={`replies-${comment.id}`} className="m-0 ml-12 list-none space-y-3 border-l border-[var(--line)] p-0 pl-3">
                        {replies.map((reply) => (
                          <li key={reply.id}>{renderComment(reply)}</li>
                        ))}
                      </ul>
                    )}
                  </li>
                )
              })}
            </ul>
          </div>
        )}

        {showCommentInput && (
          <form onSubmit={handleCommentSubmit} className="mt-4 flex gap-2">
            <Input
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder={t('post.writeComment')}
              className="flex-1"
              autoFocus
              disabled={creatingComment}
            />
            <Button type="submit" className="gap-1.5" disabled={creatingComment || !commentText.trim()}>
              Post
            </Button>
            <Button variant="ghost" size="icon" onClick={() => setShowCommentInput(false)} aria-label={t('post.cancel')} disabled={creatingComment}>
              <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true"><path fill="currentColor" d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>
            </Button>
          </form>
        )}
      </div>
      <ImageLightbox
        images={lightboxImages}
        initialIndex={lightboxIndex ?? 0}
        open={lightboxIndex !== null}
        onClose={() => setLightboxIndex(null)}
        onImageError={(index) => {
          const originalIndex = lightboxEntries[index]?.index
          if (originalIndex !== undefined) void handleMediaError(originalIndex)
        }}
      />

      <SharePostSheet postId={post.id} open={shareOpen} onOpenChange={setShareOpen} />

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{t('post.deleteTitle')}</DialogTitle>
            <DialogDescription>{t('post.deleteBody')}</DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setDeleteOpen(false)} disabled={deleting}>
              {t('post.cancel')}
            </Button>
            <Button variant="destructive" onClick={() => void confirmDelete()} disabled={deleting}>
              {deleting ? t('post.deleting') : t('post.delete')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  )
}
