import { useEffect, useState } from 'react'
import { useQuery } from '@apollo/client/react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { Search as SearchIcon } from 'lucide-react'
import AppShell from '@/components/AppShell'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import FollowButton from '@/components/FollowButton'
import { SearchMembersDocument } from '@/generated/graphql'
import { useI18n } from '../i18n'

export const Route = createFileRoute('/search')({
  component: Search,
})

export function Search() {
  const { t } = useI18n()
  const [input, setInput] = useState('')
  const [term, setTerm] = useState('')

  useEffect(() => {
    const timeout = setTimeout(() => setTerm(input.trim()), 250)
    return () => clearTimeout(timeout)
  }, [input])

  const { data, loading, error } = useQuery(SearchMembersDocument, {
    variables: { query: term, first: 20 },
    skip: !term,
  })
  const people = data?.searchMembers ?? []

  return (
    <AppShell>
      <div className="page-wrap px-4 pb-8">
        <h1 className="m-0 mb-6 text-2xl font-bold text-[var(--sea-ink)] sm:text-3xl">{t('search.heading')}</h1>

        <div className="relative mb-6">
          <SearchIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--sea-ink-soft)]" aria-hidden="true" />
          <input
            type="search"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder={t('search.placeholder')}
            aria-label={t('search.label')}
            className="w-full rounded-full border border-[var(--line)] bg-[var(--surface-strong)] py-2 pl-9 pr-3 text-sm text-[var(--sea-ink)] placeholder-[var(--sea-ink-soft)] outline-none transition focus:border-[var(--brand)]"
          />
        </div>

        {!term && (
          <p className="m-0 text-sm text-[var(--sea-ink-soft)]">
            {t('search.hint')}
          </p>
        )}

        {error && (
          <p role="alert" className="m-0 text-sm text-[#9f3030]">
            {t('search.error')}
          </p>
        )}

        {loading && (
          <div className="space-y-3" aria-busy="true">
            {[0, 1, 2].map((n) => (
              <div key={n} className="island-shell h-16 animate-pulse rounded-xl" />
            ))}
          </div>
        )}

        {!loading && !error && term && people.length === 0 && (
          <p className="m-0 text-sm text-[var(--sea-ink-soft)]">{t('search.nothing')}</p>
        )}

        {!loading && !error && people.length > 0 && (
          <ul className="m-0 space-y-3 p-0 list-none">
            {people.map((person) => (
              <li key={person.id} className="island-shell flex items-center gap-3 rounded-xl p-4">
                <Link
                  to="/profile/$username"
                  params={{ username: person.username }}
                  className="flex min-w-0 flex-1 items-center gap-3 no-underline"
                >
                  <Avatar className="h-10 w-10" aria-label={person.displayName}>
                    <AvatarFallback name={person.displayName} />
                  </Avatar>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-[var(--sea-ink)]">{person.displayName}</span>
                    <span className="block text-[0.75rem] text-[var(--sea-ink-soft)]">@{person.username}</span>
                    {person.bio && (
                      <span className="block text-[0.75rem] text-[var(--sea-ink-soft)]">{person.bio}</span>
                    )}
                  </span>
                </Link>
                <FollowButton
                  userId={person.id}
                  name={person.displayName}
                  isFollowing={person.isFollowing}
                  size="sm"
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </AppShell>
  )
}
