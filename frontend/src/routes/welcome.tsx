import { createFileRoute, Link } from '@tanstack/react-router'
import { useState } from 'react'
import type { ReactNode } from 'react'
import {
  ArrowUpRight,
  Heart,
  MessageCircle,
  Play,
  Send,
  Share2,
} from 'lucide-react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useI18n } from '../i18n'

export const Route = createFileRoute('/welcome')({
  component: Welcome,
})

/**
 * Public welcome page: colour chapters built from the brand's 60-30-10
 * palette (design.md §5). The page always uses the light anchors - it is a
 * marketing surface, like the login artwork, not a themed app screen.
 */
export function Welcome() {
  const { t } = useI18n()
  const [stage, setStage] = useState<string>('feed')

  const stages = [
    { id: 'feed', label: t('welcome.product.feed'), body: t('welcome.product.feedBody'), Preview: FeedPreview },
    { id: 'stories', label: t('welcome.product.stories'), body: t('welcome.product.storiesBody'), Preview: StoriesPreview },
    { id: 'watch', label: t('welcome.product.watch'), body: t('welcome.product.watchBody'), Preview: WatchPreview },
    { id: 'messages', label: t('welcome.product.messages'), body: t('welcome.product.messagesBody'), Preview: MessagesPreview },
  ]

  return (
    <main className="welcome-page bg-[var(--palette-dominant)] text-[var(--palette-secondary)]">
      {/* Chapter 1 - Slate White: the statement. */}
      <section className="flex min-h-svh flex-col px-5 sm:px-10">
        <header className="flex items-center justify-between gap-4 py-5">
          <Link to="/welcome" className="flex items-center gap-2 text-inherit no-underline">
            <span className="grid size-7 place-items-center rounded-full bg-[var(--palette-accent)] text-sm font-extrabold text-white">C</span>
            <span className="text-lg font-extrabold tracking-tight">Chafgram</span>
          </Link>

          <nav className="hidden items-center gap-8 text-sm font-bold md:flex">
            <Link to="/" className="text-inherit no-underline transition-opacity hover:opacity-60">{t('welcome.home')}</Link>
            <Link to="/explore" className="text-inherit no-underline transition-opacity hover:opacity-60">{t('welcome.explore')}</Link>
            <a href="#about" className="text-inherit no-underline transition-opacity hover:opacity-60">{t('welcome.about')}</a>
          </nav>

          <div className="flex items-center gap-4">
            <Link to="/login" className="text-sm font-bold text-inherit no-underline transition-opacity hover:opacity-60">
              {t('welcome.signIn')}
            </Link>
            <Link to="/register" className={ACTION}>
              {t('welcome.getStarted')}
            </Link>
          </div>
        </header>

        <div className="mt-[10vh] sm:mt-[13vh]">
          <h1 className="display-title m-0 font-bold leading-[0.86] tracking-[-0.035em]">
            <span className="welcome-rise block text-[clamp(2.9rem,11vw,11rem)] text-[var(--tone-500)]">
              {t('welcome.hero1')}
            </span>
            <span className="welcome-rise block text-[clamp(2.9rem,11vw,11rem)] [animation-delay:120ms]">
              {t('welcome.hero2')}
            </span>
          </h1>
        </div>

        <div className="mt-auto flex justify-end pb-10 pt-16">
          <div className="welcome-rise w-full max-w-sm [animation-delay:240ms] sm:w-[24vw] sm:min-w-72">
            <p className="m-0 text-lg leading-relaxed text-[var(--tone-600)]">{t('welcome.subtitle')}</p>
            <div className="mt-6 flex flex-wrap items-center gap-5">
              <Link to="/register" className={ACTION}>
                {t('welcome.getStarted')}
              </Link>
              <a href="#product" className="text-sm font-bold text-[var(--tone-600)] no-underline underline-offset-4 transition-colors hover:text-[var(--palette-secondary)] hover:underline">
                {t('welcome.learnMore')} ↓
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Chapter 2 - Deep Charcoal: privacy is the product. */}
      <section id="about" className="flex min-h-svh flex-col justify-between bg-[var(--palette-secondary)] px-5 py-16 text-[var(--palette-dominant)] sm:px-10 sm:py-20">
        <h2 className="display-title welcome-reveal m-0 max-w-[14ch] text-[clamp(2.6rem,7vw,7rem)] font-bold leading-[0.95] tracking-[-0.02em]">
          {t('welcome.privacyTitle')}
        </h2>

        <div className="grid gap-10 pt-16 sm:grid-cols-12">
          <p className="welcome-reveal m-0 max-w-xl text-lg leading-relaxed text-[color-mix(in_srgb,var(--palette-dominant)_74%,transparent)] sm:col-span-6 sm:col-start-7">
            {t('welcome.privacyBody')}
          </p>
          <p className="welcome-reveal m-0 text-base font-semibold leading-relaxed text-[color-mix(in_srgb,var(--palette-dominant)_64%,transparent)] sm:col-span-6 sm:col-start-7">
            {t('welcome.privacyList')}
          </p>
        </div>
      </section>

      {/* Chapter 3 - Slate White: the product, switched by hand. */}
      <section id="product" className="min-h-svh px-5 py-16 sm:px-10 sm:py-20">
        <h2 className="display-title welcome-reveal m-0 max-w-[16ch] text-[clamp(2.4rem,5.4vw,5.4rem)] font-bold leading-[0.95] tracking-[-0.02em]">
          {t('welcome.productTitle')}
        </h2>
        <p className="welcome-reveal mt-5 max-w-md text-lg text-[var(--tone-600)]">{t('welcome.productIntro')}</p>

        <Tabs value={stage} onValueChange={(value) => setStage(String(value))} orientation="vertical" className="mt-12 gap-10 lg:grid lg:grid-cols-12 lg:items-center">
          <TabsList variant="line" className="h-fit items-stretch gap-0 bg-transparent p-0 lg:col-span-5">
            {stages.map((item) => (
              <TabsTrigger
                key={item.id}
                value={item.id}
                className="welcome-reveal h-auto flex-col items-start gap-1 rounded-none border-0 px-4 py-4 text-left whitespace-normal data-active:bg-[var(--tone-100)] after:hidden"
              >
                <span className="text-base font-extrabold">{item.label}</span>
                <span className="text-sm font-medium text-[var(--tone-600)]">{item.body}</span>
              </TabsTrigger>
            ))}
          </TabsList>

          <div className="flex min-h-[440px] items-center justify-center lg:col-span-7">
            {stages.map((item) => (
              <TabsContent key={item.id} value={item.id} className="welcome-swap w-full">
                <item.Preview />
              </TabsContent>
            ))}
          </div>
        </Tabs>
      </section>

      {/* Chapter 4 - Royal Blue (the 10%): the close. */}
      <section className="flex min-h-[56svh] flex-col justify-center bg-[var(--palette-accent)] px-5 py-16 text-white sm:px-10">
        <h2 className="display-title welcome-reveal m-0 max-w-[18ch] text-[clamp(2.2rem,5.4vw,5rem)] font-bold leading-[0.95] tracking-[-0.02em]">
          {t('welcome.ctaTitle')}
        </h2>
        <p className="welcome-reveal mt-6 max-w-md text-lg text-[color-mix(in_srgb,white_82%,transparent)]">{t('welcome.ctaBody')}</p>
        <div className="welcome-reveal mt-8 flex flex-wrap items-center gap-5">
          <Link to="/register" className="inline-flex min-h-11 items-center justify-center rounded-full bg-white px-6 py-3 text-sm font-extrabold text-[var(--accent-700)] no-underline transition-colors hover:bg-[var(--accent-50)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
            {t('welcome.getStarted')}
          </Link>
          <Link to="/login" className="text-sm font-bold text-white underline-offset-4 hover:underline">
            {t('welcome.signIn')}
          </Link>
        </div>
      </section>

      {/* Footer - a board of tiles. */}
      <footer className="bg-[var(--palette-dominant)] p-2">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-12">
          <div className="col-span-2 flex flex-col justify-between bg-[var(--tone-100)] p-5 sm:col-span-4 sm:min-h-56">
            <div>
              <p className="m-0 text-base font-extrabold">Chafgram</p>
              <p className="mt-2 max-w-[24ch] text-sm text-[var(--tone-600)]">{t('welcome.footerNote')}</p>
            </div>
            <p className="m-0 text-xs text-[var(--tone-500)]">© {new Date().getFullYear()}</p>
          </div>

          <div className="col-span-1 bg-[var(--tone-100)] p-5 sm:col-span-5 sm:min-h-56">
            <ul className="m-0 flex list-none flex-col gap-3 p-0 text-sm font-bold">
              <li><Link to="/" className="text-inherit no-underline hover:underline">{t('welcome.home')}</Link></li>
              <li><Link to="/explore" className="text-inherit no-underline hover:underline">{t('welcome.explore')}</Link></li>
              <li><a href="#about" className="text-inherit no-underline hover:underline">{t('welcome.about')}</a></li>
              <li><Link to="/login" className="text-inherit no-underline hover:underline">{t('welcome.signIn')}</Link></li>
            </ul>
          </div>

          <Link
            to="/register"
            className="col-span-1 flex min-h-40 flex-col justify-between bg-[var(--palette-accent)] p-5 text-white no-underline sm:col-span-3 sm:min-h-56"
          >
            <span className="text-xl font-extrabold leading-tight">{t('welcome.getStarted')}</span>
            <ArrowUpRight className="size-8 self-end" aria-hidden="true" />
          </Link>

          <div className="col-span-2 overflow-hidden bg-[var(--palette-secondary)] px-5 py-6 sm:col-span-12 sm:px-8 sm:py-8">
            <span className="display-title block text-[clamp(3.2rem,11vw,10rem)] font-bold leading-none tracking-[-0.03em] text-[var(--palette-dominant)]">
              Chafgram
            </span>
          </div>
        </div>
      </footer>
    </main>
  )
}

const ACTION = 'inline-flex min-h-11 items-center justify-center rounded-full bg-[var(--palette-accent)] px-5 py-2.5 text-sm font-extrabold text-white no-underline transition-colors hover:bg-[var(--accent-700)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--palette-accent)]'

function PreviewShell({ children }: { children: ReactNode }) {
  return (
    <div data-ui className="mx-auto w-full max-w-[420px] rounded-2xl bg-[var(--tone-0)] p-3 text-[var(--sea-ink)] ring-1 ring-[var(--line)]">
      {children}
    </div>
  )
}

function FeedPreview() {
  return (
    <PreviewShell>
      <div className="flex items-center gap-2">
        <span className="grid size-9 place-items-center rounded-full bg-[var(--accent-200)] text-xs font-bold text-[var(--accent-700)]">LP</span>
        <div className="min-w-0">
          <p className="m-0 truncate text-sm font-semibold">Lena Park</p>
          <p className="m-0 text-xs text-[var(--sea-ink-soft)]">14m · public</p>
        </div>
      </div>
      <p className="mb-0 mt-3 text-sm leading-relaxed">Sprint review moved to 3pm. Slides are in the team drive.</p>
      <div className="mt-3 h-28 rounded-lg bg-[var(--accent-100)]" aria-hidden="true" />
      <div className="mt-3 flex items-center gap-5 text-xs font-semibold text-[var(--sea-ink-soft)]">
        <span className="inline-flex items-center gap-1"><Heart className="size-3.5" aria-hidden="true" /> 12</span>
        <span className="inline-flex items-center gap-1"><MessageCircle className="size-3.5" aria-hidden="true" /> 3</span>
        <span className="inline-flex items-center gap-1"><Share2 className="size-3.5" aria-hidden="true" /> 2</span>
      </div>
    </PreviewShell>
  )
}

function StoriesPreview() {
  return (
    <PreviewShell>
      <div className="relative aspect-[4/5] overflow-hidden rounded-xl bg-[var(--tone-900)] p-3 text-[var(--tone-50)]">
        <div className="flex gap-1" aria-hidden="true">
          {[0, 1, 2].map((n) => (
            <span key={n} className={`h-0.5 flex-1 rounded-full ${n === 0 ? 'bg-white' : 'bg-white/30'}`} />
          ))}
        </div>
        <div className="mt-2 flex items-center gap-2">
          <span className="grid size-7 place-items-center rounded-full bg-[var(--accent-400)] text-[10px] font-bold text-white">MP</span>
          <span className="text-xs font-semibold">Maya · 2h</span>
        </div>
        <p className="absolute inset-x-3 bottom-14 m-0 text-lg font-semibold leading-snug">All-hands at 10:00, room 4B.</p>
        <div className="absolute inset-x-3 bottom-3 flex items-center gap-2">
          <div className="flex h-8 flex-1 items-center rounded-full bg-white/15 px-3 text-xs text-white/70">Reply…</div>
          <Heart className="size-5" aria-hidden="true" />
        </div>
      </div>
      <div className="mt-3 flex items-center gap-3">
        {['L', 'M', 'J', 'K'].map((name, i) => (
          <span key={name} className={`grid size-9 place-items-center rounded-full text-xs font-bold ${i === 0 ? 'bg-[var(--accent-600)] text-white' : 'bg-[var(--tone-100)] text-[var(--tone-700)] ring-2 ring-[var(--accent-400)]'}`}>{name}</span>
        ))}
      </div>
    </PreviewShell>
  )
}

function WatchPreview() {
  return (
    <PreviewShell>
      <div className="relative aspect-[4/5] overflow-hidden rounded-xl bg-[var(--tone-900)] text-[var(--tone-50)]">
        <div className="absolute inset-0 grid place-items-center">
          <span className="grid size-14 place-items-center rounded-full bg-white/15">
            <Play className="size-6 fill-white" aria-hidden="true" />
          </span>
        </div>
        <div className="absolute inset-x-3 bottom-3">
          <p className="m-0 text-sm font-semibold">@lena · 0:42</p>
          <p className="m-0 text-xs text-white/70">Product demo, week 12</p>
          <div className="mt-2 h-1 rounded-full bg-white/20">
            <div className="h-full w-1/3 rounded-full bg-white" />
          </div>
        </div>
        <div className="absolute right-3 bottom-3 flex flex-col gap-3 text-center text-[10px] font-semibold">
          <span><Heart className="mx-auto size-5" aria-hidden="true" />12</span>
          <span><MessageCircle className="mx-auto size-5" aria-hidden="true" />4</span>
        </div>
      </div>
    </PreviewShell>
  )
}

function MessagesPreview() {
  return (
    <PreviewShell>
      <div className="flex items-center gap-2 border-b border-[var(--line)] pb-2">
        <span className="grid size-8 place-items-center rounded-full bg-[var(--accent-200)] text-[10px] font-bold text-[var(--accent-700)]">MP</span>
        <div>
          <p className="m-0 text-sm font-semibold">Maya Patel</p>
          <p className="m-0 text-[10px] text-[var(--sea-ink-soft)]">online</p>
        </div>
      </div>
      <div className="flex flex-col gap-2 py-3 text-sm">
        <p className="m-0 max-w-[80%] self-start rounded-2xl rounded-bl-sm bg-[var(--tone-100)] px-3 py-2">Do you have the Q4 deck?</p>
        <p className="m-0 max-w-[80%] self-end rounded-2xl rounded-br-sm bg-[var(--accent-600)] px-3 py-2 text-white">Sending it now.</p>
        <p className="m-0 max-w-[80%] self-start rounded-2xl rounded-bl-sm bg-[var(--tone-100)] px-3 py-2">Thanks!</p>
      </div>
      <div className="flex items-center gap-2 rounded-full bg-[var(--tone-100)] px-3 py-2 text-xs text-[var(--sea-ink-soft)]">
        Message
        <Send className="ml-auto size-3.5" aria-hidden="true" />
      </div>
    </PreviewShell>
  )
}
