import { useEffect, useState } from 'react'
import { NetworkStatus } from '@apollo/client'
import { useQuery } from '@apollo/client/react'
import { createFileRoute, Link, useSearch } from '@tanstack/react-router'
import { Search as SearchIcon } from 'lucide-react'
import AppShell from '@/components/AppShell'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import FollowButton from '@/components/FollowButton'
import { MemberDirectoryDocument } from '@/generated/graphql'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Skeleton } from '@/components/ui/skeleton'
import { Empty, EmptyDescription } from '@/components/ui/empty'
import { useI18n } from '../i18n'

export const Route = createFileRoute('/search')({
  component: Search,
  // Hashtag taps in the Watch caption link here with ?q=#tag.
  validateSearch: (search: Record<string, unknown>): { q: string } => ({
    q: typeof search.q === 'string' ? search.q : '',
  }),
})

const PAGE_SIZE = 20

export function Search() {
  const { t } = useI18n()
  const { q } = useSearch({ from: '/search' })
  const [input, setInput] = useState(q)
  const [term, setTerm] = useState(q)

  // Deep links (?q=#tag from the Watch caption) drive the input too.
  useEffect(() => {
    setInput(q)
    setTerm(q.trim())
  }, [q])

  useEffect(() => {
    const timeout = setTimeout(() => setTerm(input.trim()), 250)
    return () => clearTimeout(timeout)
  }, [input])

  // One unified directory query: an empty term lists every member, a typed
  // prefix filters the same list. Changing `term` re-runs the query from the
  // first page (cursor resets to null with the variables).
  const { data, loading, error, networkStatus, fetchMore } = useQuery(MemberDirectoryDocument, {
    variables: { query: term, first: PAGE_SIZE, cursor: null },
    notifyOnNetworkStatusChange: true,
  })
  const directory = data?.memberDirectory
  const people = directory?.members ?? []
  const nextCursor = directory?.nextCursor ?? null
  const loadingMore = networkStatus === NetworkStatus.fetchMore
  const initialLoading = loading && people.length === 0

  async function loadMore() {
    if (!nextCursor || loadingMore) return
    await fetchMore({
      variables: { query: term, first: PAGE_SIZE, cursor: nextCursor },
      updateQuery: (previous, { fetchMoreResult }) => {
        const next = fetchMoreResult?.memberDirectory
        if (!next) return previous
        const seen = new Set(previous.memberDirectory.members.map((member) => member.id))
        const merged = [
          ...previous.memberDirectory.members,
          ...next.members.filter((member) => !seen.has(member.id)),
        ]
        return {
          memberDirectory: {
            ...next,
            members: merged,
          },
        }
      },
    })
  }

  return (
    <AppShell>
      <div className="page-wrap px-4 pb-8">
        <h1 className="m-0 mb-6 text-2xl font-bold text-[var(--sea-ink)] sm:text-3xl">{t('search.heading')}</h1>

        <div className="sticky top-0 z-10 -mx-4 mb-6 bg-[var(--surface)] px-4 py-3">
          <InputGroup className="rounded-full border-[var(--line)] bg-[var(--surface-strong)]">
            <InputGroupAddon><SearchIcon aria-hidden="true" /></InputGroupAddon>
            <InputGroupInput
              type="search"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Escape') setInput('')
              }}
              placeholder={t('search.placeholder')}
              aria-label={t('search.label')}
            />
          </InputGroup>
        </div>

        {error && (
          <Alert variant="destructive" className="m-0">
            <AlertDescription>{t('search.loadError')}</AlertDescription>
          </Alert>
        )}

        {initialLoading && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" aria-busy="true">
            {[0, 1, 2, 3].map((n) => (
              <Skeleton key={n} className="island-shell h-44 rounded-xl" />
            ))}
          </div>
        )}

        {!initialLoading && !error && people.length === 0 && (
          <Empty className="m-0 p-0">
            <EmptyDescription className="m-0 text-sm text-[var(--sea-ink-soft)]">
              {term ? t('search.nothing') : t('search.onlyMember')}
            </EmptyDescription>
          </Empty>
        )}

        {!error && people.length > 0 && (
          <ul className="m-0 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {people.map((person) => {
              const status = person.status.toLowerCase()
              if (status === 'deactivated') {
                return (
                  <li key={person.id}>
                    <Card className="flex h-full flex-col items-center justify-center gap-2 rounded-xl p-4 text-center">
                      <Avatar className="size-16" aria-label={t('search.deactivated')}>
                        <AvatarFallback name={t('search.deactivated')} />
                      </Avatar>
                      <span className="text-sm font-semibold text-[var(--sea-ink-soft)]">
                        {t('search.deactivated')}
                      </span>
                    </Card>
                  </li>
                )
              }
              return (
                <li key={person.id}>
                  <Card className="flex h-full flex-col items-center gap-3 rounded-xl p-4 text-center">
                    <Link
                      to="/profile/$username"
                      params={{ username: person.username }}
                      className="flex min-w-0 flex-col items-center gap-2 no-underline"
                    >
                      <Avatar className="size-16" aria-label={person.displayName}>
                        {person.avatarUrl && <AvatarImage src={person.avatarUrl} alt={person.displayName} />}
                        <AvatarFallback name={person.displayName} seed={person.username} />
                      </Avatar>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold text-[var(--sea-ink)]">{person.displayName}</span>
                        <span className="block truncate text-[0.75rem] text-[var(--sea-ink-soft)]">@{person.username}</span>
                      </span>
                    </Link>
                    {person.bio && (
                      <span className="line-clamp-2 text-[0.75rem] text-[var(--sea-ink-soft)]">{person.bio}</span>
                    )}
                    {status === 'suspended' && (
                      <Badge variant="outline">{t('search.suspended')}</Badge>
                    )}
                    <FollowButton
                      userId={person.id}
                      name={person.displayName}
                      isFollowing={person.isFollowing}
                      size="sm"
                      disabled={status === 'suspended'}
                    />
                  </Card>
                </li>
              )
            })}
          </ul>
        )}

        {!error && nextCursor && (
          <div className="mt-6 text-center">
            <Button
              type="button"
              onClick={() => void loadMore()}
              disabled={loadingMore}
              className="px-4"
            >
              {loadingMore ? t('search.loadingMore') : t('search.loadMore')}
            </Button>
          </div>
        )}
      </div>
    </AppShell>
  )
}
