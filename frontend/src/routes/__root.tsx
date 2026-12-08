import { ApolloProvider } from '@apollo/client/react'
import { HeadContent, Scripts, createRootRoute, useLocation } from '@tanstack/react-router'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'
import { TanStackDevtools } from '@tanstack/react-devtools'
import BootSkeleton from '../components/BootSkeleton'
import LeftRail from '../components/LeftRail'
import { useHydrated } from '../hooks/useHydrated'
import { Toaster } from '../components/ui/toast'
import { I18nProvider } from '../i18n'

import appCss from '../styles.css?url'
import { useAuthBootstrap } from '../hooks/useAuthBootstrap'
import { RailProvider } from '../hooks/useRail'
import { isPublicPath } from '../lib/public-paths'
import { apolloClient } from '../lib/apollo'

export const THEME_INIT_SCRIPT = `(function(){try{var root=document.documentElement;var stored=window.localStorage.getItem('theme');var choices=['auto','light','dark','github-dark','one-dark-pro','vscode-dark','monokai'];var choice=choices.indexOf(stored)>=0?stored:'auto';var prefersDark=window.matchMedia('(prefers-color-scheme: dark)').matches;var resolved=choice==='auto'?(prefersDark?'dark':'light'):(choice==='light'?'light':'dark');root.classList.remove('light','dark');root.classList.add(resolved);if(choice==='auto'){root.removeAttribute('data-theme')}else{root.setAttribute('data-theme',choice)}root.style.colorScheme=resolved;}catch(e){}try{var m=document.cookie.match(/(?:^|; )chafgram_language=(en|ja)/);var lang=m?m[1]:window.localStorage.getItem('language:session')||window.localStorage.getItem('language');if(lang!=='ja'&&lang!=='en')lang='en';document.documentElement.setAttribute('lang',lang);if(lang!=='en')document.documentElement.setAttribute('data-language-pending','1');document.cookie='chafgram_language='+lang+';path=/;max-age=31536000;samesite=lax';}catch(e){}})();`

export const Route = createRootRoute({
  head: () => ({
    meta: [
      {
        charSet: 'utf-8',
      },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1',
      },
      {
        title: 'Chafgram',
      },
    ],
    links: [
      {
        rel: 'stylesheet',
        href: appCss,
      },
    ],
  }),
  shellComponent: RootDocument,
})

/** Shared providers for the authenticated app shell; exported so wiring is testable. */
export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <ApolloProvider client={apolloClient}>
      <RailProvider>{children}</RailProvider>
    </ApolloProvider>
  )
}

/** Public routes and booted sessions render content; protected routes show a skeleton while refreshing. */
export function BootGate({
  children,
  isPublic,
  booted,
  pathname,
}: {
  children: React.ReactNode
  isPublic: boolean
  booted: boolean
  pathname: string
}) {
  if (isPublic || booted) return <>{children}</>
  // The home feed redirects signed-out visitors to a public page, so its
    // boot state must not paint the rail first.
    return <BootSkeleton pathname={pathname} withRail={!isPublic && pathname !== '/'} />
}

function RootDocument({ children }: { children: React.ReactNode }) {
  const location = useLocation()
  const hydrated = useHydrated()
  const isPublic = isPublicPath(location.pathname)
  // SSR always renders the public shell: no authenticated data is fetched on
  // the server. Route content is revealed only after the client-side silent
  // refresh has settled, so the first GraphQL operation already has a bearer.
  const booted = useAuthBootstrap(isPublic)

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <HeadContent />
      </head>
      <body className="font-sans antialiased [overflow-wrap:anywhere] selection:bg-[rgba(79,184,178,0.24)]">
        <AppProviders>
          <I18nProvider>
            <Toaster />
            {/* Keep the rail (and the avatar initial from the local identity
                cache) visible while the silent refresh runs — the boot skeleton
                must not replace it with a solid-colour block. */}
            {!isPublic && !booted && hydrated && <LeftRail booted={false} />}
            <BootGate isPublic={isPublic} booted={booted} pathname={location.pathname}>
              {children}
            </BootGate>
          </I18nProvider>
        </AppProviders>
        <TanStackDevtools
          config={{
            position: 'bottom-right',
          }}
          plugins={[
            {
              name: 'Tanstack Router',
              render: <TanStackRouterDevtoolsPanel />,
            },
          ]}
        />
        <Scripts />
      </body>
    </html>
  )
}
