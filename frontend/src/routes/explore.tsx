import { useQuery } from '@apollo/client/react'
import { Skeleton } from '@/components/ui/skeleton'
import { createFileRoute } from '@tanstack/react-router'
import { Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import AppShell from '@/components/AppShell'
import { ExploreFeedDocument } from '@/generated/graphql'
import { useI18n } from '../i18n'

export const Route = createFileRoute('/explore')({
  component: Explore,
})

export function Explore() {
  const { t, te } = useI18n()
  const { data, loading, error } = useQuery(ExploreFeedDocument, { variables: { first: 18 } })
  const posts = data?.exploreFeed?.posts ?? []

  return (
    <AppShell>
      <div className="page-wrap px-4 pb-8 pt-6">
        <div className="flex items-center gap-4 mb-5">
          <h1 className="m-0 text-2xl font-bold text-[var(--sea-ink)] sm:text-3xl">{t('explore.heading')}</h1>
          <div className="ml-auto">
            <Button variant="ghost" size="icon" aria-label={t('search.label')} className="rounded-full border border-[var(--line)] bg-white/80">
              <Search className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy={loading}>
          {error && <p className="col-span-full text-sm text-[var(--danger-ink)]">{t('explore.couldNotLoad')} {te(error)}</p>}
          {loading && !data && [0, 1, 2].map((n) => <Skeleton key={n} className="h-48 rounded-xl" />)}
          {!loading && !error && posts.length === 0 && (
            <p className="col-span-full text-center text-sm text-[var(--sea-ink-soft)]">{t('explore.nothing')}</p>
          )}
          {posts.map((post, i) => {
            const imageUrl = post.mediaUrls[0]
            return (
              <Card key={post.id} className="feature-card rise-in overflow-hidden rounded-xl p-0" style={{ animationDelay: `${i * 90}ms` }}>
                {imageUrl && (
                  <img
                    src={imageUrl}
                    alt={post.author.displayName}
                    className="h-48 w-full object-cover"
                    loading="lazy"
                    decoding="async"
                  />
                )}
              </Card>
            )
          })}
        </section>
      </div>
    </AppShell>
  )
}
