import { useEffect, useState } from 'react'
import { useMutation, useQuery } from '@apollo/client/react'
import { UserPlus, X } from 'lucide-react'
import { useI18n } from '../i18n'
import {
  AddCloseFriendDocument,
  CloseFriendsDocument,
  RemoveCloseFriendDocument,
  SearchMembersDocument,
} from '../generated/graphql'
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { Skeleton } from './ui/skeleton'

export const CLOSE_FRIENDS_MAX = 100

/** Manage the persistent Close Friends list (Settings → Privacy and the story shortcut). */
export default function CloseFriendsManager() {
  const { t } = useI18n()
  const { data, loading } = useQuery(CloseFriendsDocument)
  const [addFriend] = useMutation(AddCloseFriendDocument, { refetchQueries: [CloseFriendsDocument] })
  const [removeFriend] = useMutation(RemoveCloseFriendDocument, { refetchQueries: [CloseFriendsDocument] })
  const [query, setQuery] = useState('')
  const [debounced, setDebounced] = useState('')

  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(query.trim()), 250)
    return () => window.clearTimeout(id)
  }, [query])

  const { data: searchData, loading: searching } = useQuery(SearchMembersDocument, {
    variables: { query: debounced, first: 20 },
    skip: debounced.length === 0,
  })

  const friends = data?.closeFriends ?? []
  const friendIds = new Set(friends.map((friend) => friend.id))
  const results = (searchData?.searchMembers ?? []).filter((member) => !friendIds.has(member.id))
  const full = friends.length >= CLOSE_FRIENDS_MAX

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="m-0 text-base font-bold text-[var(--sea-ink)]">{t('closeFriends.title')}</h2>
        <p className="m-0 text-sm text-[var(--sea-ink-soft)]">{t('closeFriends.description')}</p>
      </div>

      <Input
        aria-label={t('closeFriends.search')}
        placeholder={t('closeFriends.search')}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />

      {searching && <Skeleton className="h-10 w-full" />}
      {debounced.length > 0 && !searching && results.length === 0 && (
        <p className="m-0 text-sm text-[var(--sea-ink-soft)]">{t('closeFriends.noResults')}</p>
      )}
      {results.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-1 p-0">
          {results.map((member) => (
            <li key={member.id} className="flex items-center gap-2">
              <Avatar className="size-8" aria-label={member.displayName}>
                {member.avatarUrl && <AvatarImage src={member.avatarUrl} alt={member.displayName} />}
                <AvatarFallback name={member.displayName} seed={member.username} />
              </Avatar>
              <span className="min-w-0 flex-1 truncate text-sm text-[var(--sea-ink)]">{member.displayName}</span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                aria-label={t('closeFriends.add', { name: member.displayName })}
                disabled={full}
                onClick={() => void addFriend({ variables: { userId: member.id } })}
              >
                <UserPlus aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex items-center justify-between">
        <p className="island-kicker m-0">{t('closeFriends.listTitle')}</p>
        <span className="text-xs text-[var(--sea-ink-soft)]">
          {t('closeFriends.limit', { n: friends.length, max: CLOSE_FRIENDS_MAX })}
        </span>
      </div>

      {loading && friends.length === 0 && <Skeleton className="h-10 w-full" />}
      {!loading && friends.length === 0 && (
        <p className="m-0 text-sm text-[var(--sea-ink-soft)]">{t('closeFriends.empty')}</p>
      )}
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {friends.map((friend) => (
          <li key={friend.id} className="flex items-center gap-2">
            <Avatar className="size-8" aria-label={friend.displayName}>
              {friend.avatarUrl && <AvatarImage src={friend.avatarUrl} alt={friend.displayName} />}
              <AvatarFallback name={friend.displayName} seed={friend.username} />
            </Avatar>
            <span className="min-w-0 flex-1 truncate text-sm text-[var(--sea-ink)]">{friend.displayName}</span>
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              aria-label={t('closeFriends.remove', { name: friend.displayName })}
              onClick={() => void removeFriend({ variables: { userId: friend.id } })}
            >
              <X aria-hidden="true" />
            </Button>
          </li>
        ))}
      </ul>
    </div>
  )
}
