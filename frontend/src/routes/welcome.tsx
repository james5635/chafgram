import { createFileRoute, Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import {
  Bell,
  Clapperboard,
  Compass,
  Heart,
  Home,
  Image as ImageIcon,
  MessageCircle,
  MessageSquare,
  Plus,
  Search,
  Share2,
  User,
} from 'lucide-react'
import { useI18n } from '../i18n'

export const Route = createFileRoute('/welcome')({
  component: Welcome,
})

/**
 * Public welcome page: product-led and airy. The hero is a real fragment of
 * the app built in HTML (not a fake dashboard), followed by the surfaces,
 * the self-hosted promise and the close. Tokens come from design.md §5.
 */
export function Welcome() {
  const { t } = useI18n()

  return (
    <main className="welcome-page bg-[var(--bg-base)] text-[var(--sea-ink)]">
      <header className="mx-auto flex w-full max-w-[1240px] items-center justify-between gap-4 px-5 py-5 sm:px-8">
        <Link to="/welcome" className="flex items-center gap-2 text-inherit no-underline">
          <span className="grid size-7 place-items-center rounded-full bg-[var(--brand)] text-sm font-extrabold text-white">C</span>
          <span className="text-lg font-extrabold tracking-tight">Chafgram</span>
        </Link>

        <nav className="hidden items-center gap-7 text-sm font-bold md:flex">
          <Link to="/" className="text-inherit no-underline transition-opacity hover:opacity-60">{t('welcome.home')}</Link>
          <Link to="/explore" className="text-inherit no-underline transition-opacity hover:opacity-60">{t('welcome.explore')}</Link>
          <a href="#about" className="text-inherit no-underline transition-opacity hover:opacity-60">{t('welcome.about')}</a>
        </nav>

        <div className="flex items-center gap-3 sm:gap-4">
          <Link to="/login" className="text-sm font-bold text-inherit no-underline transition-opacity hover:opacity-60">
            {t('welcome.signIn')}
          </Link>
          <Link to="/register" className={ACTION}>
            {t('welcome.getStarted')}
          </Link>
        </div>
      </header>

      <section className="mx-auto grid w-full max-w-[1240px] items-center gap-12 px-5 pb-20 pt-8 sm:px-8 lg:grid-cols-12 lg:pt-14">
        <div className="lg:col-span-5">
          <h1 className="display-title welcome-rise m-0 text-[clamp(2.6rem,5vw,4.6rem)] font-bold leading-[0.98] tracking-[-0.03em]">
            {t('welcome.hero1')}
            <br />
            {t('welcome.hero2')}
          </h1>
          <p className="welcome-rise mt-6 max-w-md text-lg leading-relaxed text-[var(--sea-ink-soft)] [animation-delay:100ms]">
            {t('welcome.subtitle')}
          </p>
          <div className="welcome-rise mt-8 flex flex-wrap items-center gap-5 [animation-delay:180ms]">
            <Link to="/register" className={ACTION}>
              {t('welcome.getStarted')}
            </Link>
            <a href="#product" className="text-sm font-bold text-[var(--sea-ink-soft)] underline-offset-4 transition-colors hover:text-[var(--sea-ink)] hover:underline">
              {t('welcome.learnMore')} ↓
            </a>
          </div>
          <p className="welcome-rise mt-10 text-sm font-semibold text-[var(--sea-ink-soft)] [animation-delay:260ms]">
            {t('welcome.privacyList')}
          </p>
        </div>

        <div className="welcome-rise lg:col-span-7 [animation-delay:160ms]">
          <AppWindow />
        </div>
      </section>

      <section id="product" className="bg-[var(--tone-100)] px-5 py-16 sm:px-8 sm:py-20">
        <div className="mx-auto w-full max-w-[1240px]">
          <h2 className="display-title welcome-reveal m-0 max-w-[16ch] text-[clamp(2.2rem,4.6vw,4.2rem)] font-bold leading-[0.98] tracking-[-0.02em]">
            {t('welcome.productTitle')}
          </h2>
          <p className="welcome-reveal mt-6 text-[clamp(1.4rem,2.6vw,2.2rem)] font-extrabold leading-tight tracking-[-0.01em]">
            Feed. Stories. Watch. Messages.
          </p>
          <p className="welcome-reveal mt-4 max-w-md text-base text-[var(--sea-ink-soft)]">
            {t('welcome.productIntro')}
          </p>
        </div>
      </section>

      <section id="about" className="bg-[var(--surface-strong)] px-5 py-16 sm:px-8 sm:py-24">
        <div className="mx-auto grid w-full max-w-[1240px] gap-8 sm:grid-cols-12 sm:gap-10">
          <h2 className="display-title welcome-reveal m-0 max-w-[13ch] text-[clamp(2.4rem,5.6vw,5.6rem)] font-bold leading-[0.96] tracking-[-0.02em] sm:col-span-7">
            {t('welcome.privacyTitle')}
          </h2>
          <div className="sm:col-span-5 sm:pt-2">
            <p className="welcome-reveal m-0 text-lg leading-relaxed text-[var(--sea-ink-soft)]">
              {t('welcome.privacyBody')}
            </p>
            <p className="welcome-reveal mt-6 text-sm font-bold text-[var(--sea-ink-soft)]">
              {t('welcome.privacyList')}
            </p>
          </div>
        </div>
      </section>

      <section className="bg-[var(--brand)] px-5 py-16 text-white sm:px-8 sm:py-20">
        <div className="mx-auto flex w-full max-w-[1240px] flex-col items-start justify-between gap-8 sm:flex-row sm:items-end">
          <div>
            <h2 className="display-title welcome-reveal m-0 max-w-[18ch] text-[clamp(2rem,4.4vw,3.8rem)] font-bold leading-[0.98] tracking-[-0.02em]">
              {t('welcome.ctaTitle')}
            </h2>
            <p className="welcome-reveal mt-5 max-w-md text-base text-[color-mix(in_srgb,white_82%,transparent)]">
              {t('welcome.ctaBody')}
            </p>
          </div>
          <div className="welcome-reveal flex flex-wrap items-center gap-5">
            <Link to="/register" className="inline-flex min-h-11 items-center justify-center rounded-full bg-white px-6 py-3 text-sm font-extrabold text-[var(--accent-700)] no-underline transition-colors hover:bg-[var(--accent-50)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
              {t('welcome.getStarted')}
            </Link>
            <Link to="/login" className="text-sm font-bold text-white underline-offset-4 hover:underline">
              {t('welcome.signIn')}
            </Link>
          </div>
        </div>
      </section>

      <footer className="px-5 py-10 sm:px-8">
        <div className="mx-auto flex w-full max-w-[1240px] flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <span className="grid size-6 place-items-center rounded-full bg-[var(--brand)] text-xs font-extrabold text-white">C</span>
            <span className="text-sm font-extrabold">Chafgram</span>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold text-[var(--sea-ink-soft)]">
            <Link to="/" className="text-inherit no-underline hover:text-[var(--sea-ink)]">{t('welcome.home')}</Link>
            <Link to="/explore" className="text-inherit no-underline hover:text-[var(--sea-ink)]">{t('welcome.explore')}</Link>
            <a href="#about" className="text-inherit no-underline hover:text-[var(--sea-ink)]">{t('welcome.about')}</a>
            <Link to="/login" className="text-inherit no-underline hover:text-[var(--sea-ink)]">{t('welcome.signIn')}</Link>
          </div>
          <p className="m-0 text-xs text-[var(--sea-ink-soft)]">© {new Date().getFullYear()} · {t('welcome.footerNote')}</p>
        </div>
      </footer>
    </main>
  )
}

const ACTION = 'inline-flex min-h-11 items-center justify-center rounded-full bg-[var(--brand)] px-5 py-2.5 text-sm font-extrabold text-white no-underline transition-colors hover:bg-[var(--brand-dark)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]'

/** A believable fragment of the product: rail, stories, composer and feed. */
function AppWindow() {
  const { t } = useI18n()
  const nav = [
    { label: t('nav.home'), icon: Home, active: true },
    { label: t('nav.search'), icon: Search },
    { label: t('nav.explore'), icon: Compass },
    { label: t('nav.watch'), icon: Clapperboard },
    { label: t('nav.messages'), icon: MessageSquare },
    { label: t('nav.notifications'), icon: Bell },
    { label: t('nav.profile'), icon: User },
  ]
  const rings = [
    { initials: 'DA', name: 'You', self: true },
    { initials: 'LP', name: 'Lena' },
    { initials: 'MP', name: 'Maya' },
    { initials: 'JK', name: 'Jon' },
    { initials: 'SN', name: 'Sara' },
  ]

  return (
    <div data-ui className="rounded-[1.4rem] bg-[var(--tone-100)] p-2 ring-1 ring-[var(--line)] sm:p-3">
      <div className="overflow-hidden rounded-[1rem] bg-[var(--surface-strong)]">
        <div className="flex items-center justify-between gap-3 border-b border-[var(--line)] px-4 py-3">
          <p className="m-0 flex items-center gap-2 text-xs font-extrabold">
            <span className="grid size-5 place-items-center rounded-full bg-[var(--brand)] text-[10px] text-white">A</span>
            Acme HQ
          </p>
          <span className="rounded-full bg-[var(--tone-100)] px-2.5 py-1 text-[10px] font-bold text-[var(--sea-ink-soft)]">
            {t('welcome.previewWorkspace')}
          </span>
        </div>

        <div className="flex">
          <aside className="hidden w-36 shrink-0 border-r border-[var(--line)] p-3 sm:block">
            <ul className="m-0 flex list-none flex-col gap-0.5 p-0 text-[11px] font-semibold">
              {nav.map(({ label, icon: Icon, active }) => (
                <li
                  key={label}
                  className={`flex items-center gap-2 rounded-lg px-2 py-1.5 ${active ? 'bg-[var(--brand-light)] text-[var(--brand-dark)]' : 'text-[var(--sea-ink-soft)]'}`}
                >
                  <Icon className="size-3.5" aria-hidden="true" />
                  {label}
                </li>
              ))}
            </ul>
            <div className="mt-6 flex items-center gap-2 rounded-lg bg-[var(--tone-100)] p-2">
              <span className="grid size-6 place-items-center rounded-full bg-[var(--accent-200)] text-[9px] font-bold text-[var(--accent-700)]">DA</span>
              <span className="text-[10px] font-bold">Dev Admin</span>
            </div>
          </aside>

          <div className="min-w-0 flex-1 p-3 sm:p-4">
            <div className="flex items-center justify-between">
              <p className="m-0 text-sm font-extrabold">{t('nav.home')}</p>
              <Bell className="size-3.5 text-[var(--sea-ink-soft)]" aria-hidden="true" />
            </div>

            <div className="mt-3 flex gap-3 overflow-hidden" aria-hidden="true">
              {rings.map((ring) => (
                <div key={ring.initials} className="flex w-11 shrink-0 flex-col items-center gap-1">
                  <span className={`relative grid size-9 place-items-center rounded-full bg-[var(--tone-100)] text-[9px] font-bold text-[var(--tone-700)] ${ring.self ? 'ring-2 ring-[var(--tone-200)]' : 'ring-2 ring-[var(--accent-400)]'}`}>
                    {ring.initials}
                    {ring.self && <Plus className="absolute -bottom-0.5 -right-0.5 size-3 rounded-full bg-[var(--brand)] p-0.5 text-white" />}
                  </span>
                  <span className="w-full truncate text-center text-[9px] text-[var(--sea-ink-soft)]">{ring.name}</span>
                </div>
              ))}
            </div>

            <div className="mt-3 flex items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2">
              <span className="grid size-6 place-items-center rounded-full bg-[var(--accent-200)] text-[8px] font-bold text-[var(--accent-700)]">DA</span>
              <span className="truncate text-[11px] text-[var(--sea-ink-soft)]">{t('feed.prompt')}</span>
              <span className="ml-auto grid size-5 shrink-0 place-items-center rounded-full bg-[var(--brand)] text-white">
                <Plus className="size-3" aria-hidden="true" />
              </span>
            </div>

            <Post
              initials="LP"
              name="Lena Park"
              time="14m · public"
              body="Sprint review moved to 3pm. Slides are in the team drive."
            />

            <Post
              initials="MP"
              name="Maya Patel"
              time="1h · public"
              body="The new plants survived the move."
            >
              <div className="mt-2 grid h-20 place-items-center rounded-lg bg-[var(--accent-100)] text-[var(--accent-500)]">
                <ImageIcon className="size-5" aria-hidden="true" />
              </div>
            </Post>
          </div>
        </div>
      </div>
    </div>
  )
}

function Post({ initials, name, time, body, children }: {
  initials: string
  name: string
  time: string
  body: string
  children?: ReactNode
}) {
  return (
    <div className="mt-3 rounded-xl border border-[var(--line)] p-3">
      <div className="flex items-center gap-2">
        <span className="grid size-7 place-items-center rounded-full bg-[var(--accent-200)] text-[9px] font-bold text-[var(--accent-700)]">{initials}</span>
        <div className="min-w-0">
          <p className="m-0 truncate text-[11px] font-bold">{name}</p>
          <p className="m-0 text-[9px] text-[var(--sea-ink-soft)]">{time}</p>
        </div>
      </div>
      <p className="mb-0 mt-2 text-[11px] leading-relaxed">{body}</p>
      {children}
      <div className="mt-2 flex items-center gap-4 text-[9px] font-semibold text-[var(--sea-ink-soft)]">
        <span className="inline-flex items-center gap-1"><Heart className="size-3" aria-hidden="true" /> 12</span>
        <span className="inline-flex items-center gap-1"><MessageCircle className="size-3" aria-hidden="true" /> 3</span>
        <span className="inline-flex items-center gap-1"><Share2 className="size-3" aria-hidden="true" /> 2</span>
      </div>
    </div>
  )
}
