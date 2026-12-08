import { useMutation, useQuery } from '@apollo/client/react'
import { Skeleton } from '@/components/ui/skeleton'
import { Empty, EmptyDescription } from '@/components/ui/empty'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { createFileRoute } from '@tanstack/react-router'
import { LoaderCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { gradientPlaceholder } from '@/lib/placeholders'
import { palette } from '@/lib/palette'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import AppShell from '../components/AppShell'
import { useBusy } from '../hooks/useBusy'
import {
  MarkNotificationsReadDocument,
  MyNotificationsDocument,
  UnreadNotificationsDocument,
  type MyNotificationsQuery,
} from '../generated/graphql'
import { useI18n, type TranslationKey } from '../i18n'

export const Route = createFileRoute('/notifications')({
  component: Notifications,
})

const TABS = ['notifications.tabs.all', 'notifications.tabs.likes', 'notifications.tabs.comments', 'notifications.tabs.follows', 'notifications.tabs.mentions'] as const
const THUMBNAILS = [
  gradientPlaceholder({ colors: [palette.accent300, palette.accent600], width: 96, height: 64 }),
  gradientPlaceholder({ colors: [palette.accent200, palette.accent400], width: 96, height: 64 }),
  gradientPlaceholder({ colors: [palette.accent100, palette.accent500], width: 96, height: 64 }),
]

const ACTION_KEYS: Record<string, TranslationKey> = {
  FOLLOW: 'notifications.actions.followed',
  LIKE: 'notifications.actions.liked',
  COMMENT: 'notifications.actions.commented',
  REPLY: 'notifications.actions.replied',
  MENTION: 'notifications.actions.mentioned',
  MESSAGE: 'notifications.actions.messaged',
  SYSTEM: 'notifications.actions.updated',
}

type Notification = MyNotificationsQuery['myNotifications'][number]

export function actionText(notification: Notification, t: (key: TranslationKey) => string): string {
  if (notification.type === 'LIKE' && notification.entityType?.toUpperCase() === 'STORY') {
    return t('notifications.reactedStory')
  }
  return t(ACTION_KEYS[notification.type] ?? 'notifications.actions.default')
}

export function Notifications() {
  const { t, te } = useI18n()
  const { data, loading, error } = useQuery(MyNotificationsDocument, { variables: { first: 30 } })
  const { data: unreadData } = useQuery(UnreadNotificationsDocument)
  const [markAllReadMutation] = useMutation(MarkNotificationsReadDocument, {
    refetchQueries: [MyNotificationsDocument, UnreadNotificationsDocument],
  })
  const { busy, run } = useBusy()
  const busyLabel = t('notifications.updating')

  const notifications = data?.myNotifications ?? []
  const unread = unreadData?.unreadNotifications ?? 0

  async function markAllRead() {
    await run(() => markAllReadMutation())
  }

  return (
    <AppShell>
      <div className="page-wrap px-4 pb-8 pt-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h1 className="m-0 text-2xl font-bold text-[var(--sea-ink)] sm:text-3xl">{t('notifications.heading')}</h1>
            {unread > 0 && <p className="m-0 mt-1 text-xs text-[var(--sea-ink-soft)]">{unread} unread</p>}
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void markAllRead()}
            disabled={unread === 0 || busy}
            aria-busy={busy}
            aria-label={busy ? t('notifications.updateLabel') : undefined}
            className="gap-2"
          >
            {busy ? (
              <>
                <LoaderCircle className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                <span>{busyLabel}</span>
              </>
            ) : (
              t('notifications.markAllRead')
            )}
          </Button>
        </div>

        <Tabs defaultValue={TABS[0]} className="mb-5 border-b border-[var(--line)]">
          <TabsList className="flex gap-5 overflow-x-auto no-scrollbar rounded-none bg-transparent p-0">
            {TABS.map((tabKey) => (
              <TabsTrigger key={tabKey} value={tabKey} className="whitespace-nowrap rounded-none border-b-2 border-transparent pb-2 text-sm font-semibold data-active:border-[var(--brand)] data-active:text-[var(--brand-dark)]">
                {t(tabKey)}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        <Card className="overflow-hidden rounded-xl" aria-busy={loading}>
          {error && (
            <Alert variant="destructive" className="m-0 p-5">
              <AlertDescription>{t('notifications.couldNotLoad')} {te(error)}</AlertDescription>
            </Alert>
          )}
          {loading && !data && <Skeleton className="h-40" />}
          {!loading && !error && notifications.length === 0 && (
            <Empty className="m-0 p-6">
              <EmptyDescription className="m-0 text-sm text-[var(--sea-ink-soft)]">{t('notifications.nothing')}</EmptyDescription>
            </Empty>
          )}
          {notifications.map((notification, i) => (
            <article
              key={notification.id}
              className={`flex items-center gap-3 px-4 py-3.5 sm:px-5 ${i < notifications.length - 1 ? 'border-b border-[var(--line)]' : ''} ${notification.readAt ? '' : 'bg-[var(--brand-light)]/30'}`}
            >
              <Avatar
                className="size-8"
                aria-label={notification.actor?.displayName ?? t('notifications.unknownMember')}
              >
                {notification.actor?.avatarUrl && (
                  <AvatarImage src={notification.actor.avatarUrl} alt={notification.actor.displayName} />
                )}
                <AvatarFallback
                  name={notification.actor?.displayName ?? t('notifications.unknownMember')}
                  seed={notification.actor?.username}
                />
              </Avatar>
              <div className="flex-1 min-w-0">
                <p className="m-0 text-sm leading-6 text-[var(--sea-ink)]">
                  <span className="font-semibold">{notification.actor?.displayName ?? t('notifications.unknownActor')}</span>{' '}
                  {actionText(notification, t)}
                </p>
                <span className="text-[0.7rem] text-[var(--sea-ink-soft)]">{notification.createdAt}</span>
              </div>
              {notification.type === 'FOLLOW' ? (
                <Button variant="outline" size="sm" className="rounded-full border-[var(--brand)] px-4 text-xs text-[var(--brand-dark)]">{t('follow.follow')}</Button>
              ) : (
                <img src={THUMBNAILS[i % THUMBNAILS.length]} alt="" className="h-9 w-12 shrink-0 rounded-md object-cover" />
              )}
              {!notification.readAt && <span className="h-2 w-2 flex-shrink-0 rounded-full bg-[var(--brand)]" aria-hidden="true" />}
            </article>
          ))}
        </Card>
      </div>
    </AppShell>
  )
}
