import { useMutation, useQuery } from '@apollo/client/react'
import { Link2, Send } from 'lucide-react'
import { useI18n } from '../i18n'
import { ConversationsDocument, SendMessageDocument } from '../generated/graphql'
import { Button } from './ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from './ui/sheet'
import { Skeleton } from './ui/skeleton'
import { toast } from './ui/toast'

interface SharePostSheetProps {
  postId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** Share sheet: copy the post link or forward the post into a conversation. */
export default function SharePostSheet({ postId, open, onOpenChange }: SharePostSheetProps) {
  const { t } = useI18n()
  const { data, loading } = useQuery(ConversationsDocument, {
    variables: { first: 50 },
    skip: !open,
  })
  const [sendMessage, { loading: sending }] = useMutation(SendMessageDocument)
  const conversations = data?.conversations ?? []

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/post/${postId}`)
      toast.add({ title: t('share.copied') })
    } catch {
      toast.add({ title: t('share.failed') })
    }
  }

  async function sendTo(conversationId: string) {
    try {
      await sendMessage({ variables: { conversationId, postId } })
      toast.add({ title: t('share.sent') })
      onOpenChange(false)
    } catch {
      toast.add({ title: t('share.failed') })
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-sm">
        <SheetHeader>
          <SheetTitle>{t('share.title')}</SheetTitle>
          <SheetDescription className="sr-only">{t('share.title')}</SheetDescription>
        </SheetHeader>

        <div className="flex flex-col gap-5 p-4">
          <Button type="button" variant="outline" className="justify-start gap-2" onClick={() => void copyLink()}>
            <Link2 aria-hidden="true" />
            {t('share.copyLink')}
          </Button>

          <div>
            <p className="island-kicker mb-2">{t('share.sendViaDm')}</p>
            {loading && <Skeleton className="h-10 w-full" />}
            {!loading && conversations.length === 0 && (
              <p className="m-0 text-sm text-[var(--sea-ink-soft)]">{t('share.noConversations')}</p>
            )}
            <ul className="m-0 flex list-none flex-col gap-1 p-0">
              {conversations.map((conversation) => (
                <li key={conversation.id}>
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={sending}
                    onClick={() => void sendTo(conversation.id)}
                    className="w-full justify-start gap-2"
                  >
                    <Send aria-hidden="true" />
                    {conversation.title
                      ?? (conversation.type === 'direct' ? t('messages.directMessage') : t('messages.group'))}
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
