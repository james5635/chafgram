import { useMutation, useQuery } from '@apollo/client/react'
import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { Search, Send } from 'lucide-react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { Skeleton } from '@/components/ui/skeleton'
import { Message, MessageContent } from '@/components/ui/message'
import PostShareCard from '@/components/PostShareCard'
import StoryShareCard from '@/components/StoryShareCard'
import { Bubble, BubbleContent } from '@/components/ui/bubble'
import {
  MessageScroller,
  MessageScrollerContent,
  MessageScrollerProvider,
  MessageScrollerItem,
  MessageScrollerViewport,
} from '@/components/ui/message-scroller'
import AppShell from '@/components/AppShell'
import { BusyOverlay } from '@/components/BusyOverlay'
import { useI18n } from '../i18n'
import { useBusy } from '@/hooks/useBusy'
import {
  ConversationsDocument,
  MarkConversationReadDocument,
  MessagesDocument,
  SendMessageDocument,
  MeDocument,
} from '@/generated/graphql'

export const Route = createFileRoute('/messages')({
  component: Messages,
})

export function Messages() {
  const { t } = useI18n()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [query, setQuery] = useState('')
  const [error, setError] = useState<string | null>(null)
  const { busy, run } = useBusy()
  const busyLabel = t('messages.sending')

  const { data: meData } = useQuery(MeDocument)
  const { data: conversationsData, loading: conversationsLoading } = useQuery(ConversationsDocument)
  const conversations = conversationsData?.conversations ?? []
  const needle = query.trim().toLowerCase()
  const visibleConversations = needle
    ? conversations.filter((conversation) =>
        (conversation.title ?? (conversation.type === 'direct' ? t('messages.directMessage') : t('messages.group')))
          .toLowerCase()
          .includes(needle),
      )
    : conversations

  const activeId = selectedId ?? conversations[0]?.id ?? null
  const { data: messagesData, loading: messagesLoading } = useQuery(MessagesDocument, {
    variables: { conversationId: activeId ?? '', first: 50 },
    skip: !activeId,
  })
  const messages = messagesData?.messages ?? []

  const [sendMessage] = useMutation(SendMessageDocument, {
    refetchQueries: [MessagesDocument],
  })
  const [markRead] = useMutation(MarkConversationReadDocument)

  useEffect(() => {
    if (!activeId) return
    void markRead({ variables: { id: activeId } })
  }, [activeId, markRead])

  async function send() {
    const body = draft.trim()
    if (!body || !activeId) return

    await run(async () => {
      setError(null)
      try {
        await sendMessage({ variables: { conversationId: activeId, body } })
        setDraft('')
      } catch {
        setError(t('messages.sendFailed'))
      }
    })
  }

  return (
    <AppShell>
      <div className="flex h-[calc(100dvh-2.5rem)] min-h-[520px] flex-col px-4 pb-4">
        <div className="island-shell rise-in flex min-h-0 flex-1 overflow-hidden rounded-xl">
          <div className="flex min-h-0 w-full flex-col border-r border-[var(--line)] sm:w-72 lg:w-80">
            <div className="border-b border-[var(--line)] px-4 py-4">
              <h1 className="m-0 text-lg font-bold text-[var(--sea-ink)]">{t('messages.heading')}</h1>
              <InputGroup className="mt-3 rounded-full border-[var(--line)] bg-white/80">
                <InputGroupAddon><Search className="size-3.5" aria-hidden="true" /></InputGroupAddon>
                <InputGroupInput
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={t('messages.searchPlaceholder')}
                  aria-label={t('messages.searchLabel')}
                  className="text-xs"
                />
              </InputGroup>
            </div>

            <ul className="min-h-0 flex-1 overflow-y-auto" aria-label={t('messages.conversations')} aria-busy={conversationsLoading}>
              {conversationsLoading && <li><Skeleton className="m-3 h-20 rounded-xl" /></li>}
              {!conversationsLoading && conversations.length === 0 && (
                <li className="px-4 py-6 text-center text-xs text-[var(--sea-ink-soft)]">{t('messages.noConversations')}</li>
              )}
              {!conversationsLoading && conversations.length > 0 && visibleConversations.length === 0 && (
                <li className="px-4 py-6 text-center text-xs text-[var(--sea-ink-soft)]">{t('messages.noMatch')} “{query.trim()}”.</li>
              )}
              {visibleConversations.map((conversation) => (
                <li key={conversation.id} className="border-b border-[var(--line)]">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setSelectedId(conversation.id)}
                    aria-current={conversation.id === activeId ? 'true' : undefined}
                    className={`flex w-full items-center gap-3 px-3 py-3 text-left font-normal ${conversation.id === activeId ? 'bg-[var(--brand-light)]/70' : 'hover:bg-[var(--brand-light)]/40'}`}
                  >
                    <Avatar className="h-8 w-8" aria-label={conversation.title ?? t('messages.conversation')}>
                      <AvatarFallback name={conversation.title ?? t('messages.conversation')} />
                    </Avatar>
                    <span className="flex-1 min-w-0">
                      <span className="block truncate text-sm font-semibold text-[var(--sea-ink)]">
                        {conversation.title ?? (conversation.type === 'direct' ? t('messages.directMessage') : t('messages.group'))}
                      </span>
                      <span className="block truncate text-xs text-[var(--sea-ink-soft)]">
                        {conversation.updatedAt}
                      </span>
                    </span>
                  </Button>
                </li>
              ))}
            </ul>
          </div>

          <>
            <span className="sr-only" role="status" aria-live="polite">{busy ? busyLabel : ''}</span>
            <div className="relative hidden min-h-0 flex-1 flex-col sm:flex" aria-busy={busy}>
              <div inert={busy ? true : undefined} className="flex min-h-0 flex-1 flex-col">
                <div className="flex items-center gap-2 border-b border-[var(--line)] px-4 py-3">
                  <div className="flex-1">
                    <p className="m-0 text-sm font-semibold text-[var(--sea-ink)]">
                      {conversations.find((conversation) => conversation.id === activeId)?.title ?? t('messages.selectConversation')}
                    </p>
                    <p className="m-0 text-[0.7rem] text-[var(--sea-ink-soft)]">{t('messages.directMessage')}</p>
                  </div>
                </div>
  
                <MessageScrollerProvider>
                <MessageScroller
                  className="min-h-0 flex-1 bg-[var(--foam)]/40 p-4"
                  aria-busy={messagesLoading}
                >
                  <MessageScrollerViewport>
                    <MessageScrollerContent className="gap-3">
                      {!activeId && <p className="text-center text-sm text-[var(--sea-ink-soft)]">{t('messages.chooseConversation')}</p>}
                      {messagesLoading && <Skeleton className="h-20 rounded-xl" />}
                      {!messagesLoading && activeId && messages.length === 0 && (
                        <p className="text-center text-sm text-[var(--sea-ink-soft)]">{t('messages.noMessages')}</p>
                      )}
                      {messages.map((message) => {
                        const mine = message.senderId === meData?.me.id
                        return (
                          <MessageScrollerItem key={message.id}>
                            <Message align={mine ? 'end' : 'start'}>
                              <MessageContent>
                                <Bubble variant={mine ? 'default' : 'outline'} align={mine ? 'end' : 'start'} className="max-w-[75%] rounded-xl">
                                  <BubbleContent className={`rounded-xl px-3 py-2 text-sm ${mine ? '' : 'text-[var(--sea-ink)]'}`}>
                                    {message.sharedStory ? (
                                      <div className="flex flex-col gap-2">
                                        {message.body && <p className="m-0 leading-6">{message.body}</p>}
                                        <StoryShareCard story={message.sharedStory} />
                                      </div>
                                    ) : message.type === 'post' ? (
                                      <PostShareCard post={message.sharedPost} />
                                    ) : (
                                      <p className="m-0 leading-6">{message.body}</p>
                                    )}
                                    <p className={`m-0 mt-0.5 text-right text-[0.65rem] ${mine ? 'text-white/75' : 'text-[var(--sea-ink-soft)]'}`}>{message.createdAt}</p>
                                  </BubbleContent>
                                </Bubble>
                              </MessageContent>
                            </Message>
                          </MessageScrollerItem>
                        )
                      })}
                    </MessageScrollerContent>
                  </MessageScrollerViewport>
                </MessageScroller>
                </MessageScrollerProvider>
  
                {error && (
                  <Alert variant="destructive" className="m-0 px-4 pb-2">
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                )}
  
                <div className="border-t border-[var(--line)] p-3">
                  <InputGroup className="rounded-full border-[var(--line)] bg-white">
                    <InputGroupInput
                      type="text"
                      value={draft}
                      onChange={(event) => setDraft(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') void send()
                      }}
                      placeholder={t('messages.typeMessagePlaceholder')}
                      aria-label={t('messages.typeMessage')}
                      disabled={!activeId || busy}
                    />
                    <InputGroupAddon align="inline-end">
                      <Button
                        type="button"
                        onClick={() => void send()}
                        disabled={!activeId || !draft.trim() || busy}
                        aria-label={t('messages.sendMessage')}
                        size="icon-sm"
                      >
                        <Send className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </InputGroupAddon>
                  </InputGroup>
                </div>
              </div>
              {busy && <BusyOverlay label={busyLabel} />}
            </div>
          </>
        </div>
      </div>
    </AppShell>
  )
}
