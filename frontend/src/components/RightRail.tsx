import { Link } from '@tanstack/react-router'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { TrendingUp, ChevronRight } from 'lucide-react'
import { useI18n } from '../i18n'

export default function RightRail() {
  const { t } = useI18n()
const FOLLOW_SUGGESTIONS = [
  { name: 'Mey Sokka', handle: 'mey', followers: t('rightRail.followers1'), avatar: undefined, initials: 'MS' },
  { name: 'Dara Chan', handle: 'dara', followers: t('rightRail.followers2'), avatar: undefined, initials: 'DR' },
  { name: 'Vichea', handle: 'vichea', followers: t('rightRail.followers3'), avatar: undefined, initials: 'VC' },
]

const TRENDING = [
  { rank: 1, topic: t('rightRail.topic1'), posts: t('rightRail.posts1') },
  { rank: 2, topic: t('rightRail.topic2'), posts: t('rightRail.posts2') },
  { rank: 3, topic: t('rightRail.topic3'), posts: t('rightRail.posts3') },
  { rank: 4, topic: t('rightRail.topic4'), posts: t('rightRail.posts4') },
  { rank: 5, topic: t('rightRail.topic5'), posts: t('rightRail.posts5') },
]

  return (
    <aside className="hidden w-80 flex-col gap-6 lg:block">
      <Card className="rounded-xl p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="m-0 text-lg font-bold text-[var(--sea-ink)]">{t('rightRail.whoToFollow')}</h3>
          <Link
            to="/explore"
            className="text-[0.75rem] font-semibold text-[var(--brand-dark)] no-underline transition hover:underline"
          >
            {t('rightRail.seeAll')}
            <ChevronRight className="h-3.5 w-3.5 ml-0.5 inline" aria-hidden="true" />
          </Link>
        </div>
        <div className="space-y-3">
          {FOLLOW_SUGGESTIONS.map((person, i) => (
            <div key={i} className="flex items-center gap-3">
              <Avatar className="h-8 w-8" aria-label={person.name}>
                {person.avatar && <AvatarImage src={person.avatar} alt={person.name} />}
                <AvatarFallback name={person.name} seed={person.handle} />
              </Avatar>
              <div className="flex-1 min-w-0">
                <p className="m-0 text-sm font-semibold text-[var(--sea-ink)] leading-none">
                  {person.name}
                </p>
                <p className="m-0 text-[0.75rem] text-[var(--sea-ink-soft)] leading-none">
                  {person.followers}
                </p>
              </div>
              <Button variant="outline" size="sm" className="rounded-full text-xs font-semibold">
                {t('rightRail.follow')}
              </Button>
            </div>
          ))}
        </div>
      </Card>

      <Card className="rounded-xl p-5">
        <div className="flex items-center gap-2 mb-4">
          <h3 className="m-0 flex items-center gap-1.5 text-lg font-bold text-[var(--sea-ink)]">
            <TrendingUp className="h-5 w-5 text-amber-500" aria-hidden="true" />
            {t('rightRail.trending')}
          </h3>
        </div>
        <ol className="list-none m-0 p-0 space-y-3">
          {TRENDING.map((item) => (
            <li key={item.rank} className="flex items-center gap-3">
              <span className="w-5 text-center text-xs font-bold text-[var(--sea-ink-soft)]">
                {item.rank}
              </span>
              <div className="flex-1 min-w-0">
                <p className="m-0 text-sm font-semibold text-[var(--sea-ink)] leading-none">
                  {item.topic}
                </p>
                <p className="m-0 text-[0.75rem] text-[var(--sea-ink-soft)] leading-none">
                  {item.posts}
                </p>
              </div>
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[var(--sea-ink-soft)]" aria-hidden="true" />
            </li>
          ))}
        </ol>
      </Card>

      <Card className="rounded-xl p-5 text-center">
        <div className="flex flex-col items-center gap-3">
          <div className="relative w-full">
            <svg viewBox="0 0 200 90" className="w-full h-24" aria-hidden="true">
              <path d="M20 70 Q80 90 180 50 L180 90 L20 90 Z" fill="var(--accent-100)" />
              <path d="M185 12 L30 55 L85 62 L120 85 L135 60 L185 12 Z" fill="var(--accent-400)" />
              <path d="M185 12 L85 62 L135 60 Z" fill="var(--accent-500)" />
              <path d="M30 55 L185 12 L135 60 Z" fill="none" stroke="var(--accent-600)" strokeWidth="1.5" strokeLinejoin="round" />
              <path d="M120 85 L135 60 L185 12" fill="none" stroke="var(--accent-600)" strokeWidth="1.5" strokeLinejoin="round" />
            </svg>
          </div>
          <h3 className="m-0 text-lg font-bold text-[var(--sea-ink)]">{t('rightRail.joinTitle')}</h3>
          <p className="m-0 text-sm text-[var(--sea-ink-soft)] leading-6 max-w-xs mx-auto">
            {t('rightRail.joinBody')}
          </p>
          <Link to="/welcome" className="rounded-full border border-[var(--brand)] bg-[var(--brand)] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[var(--brand-dark)]">
            {t('rightRail.signUp')}
          </Link>
        </div>
      </Card>
    </aside>
  )
}
