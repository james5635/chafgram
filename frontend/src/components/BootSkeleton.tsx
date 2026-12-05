import { Skeleton } from './ui/skeleton'

interface BootSkeletonProps {
  pathname: string
  withRail?: boolean
}

type Shape = 'feed' | 'explore' | 'messages' | 'list' | 'profile' | 'form' | 'search' | 'generic'

function shapeFor(pathname: string): Shape {
  if (pathname === '/') return 'feed'
  if (pathname.startsWith('/explore')) return 'explore'
  if (pathname.startsWith('/messages')) return 'messages'
  if (pathname.startsWith('/notifications')) return 'list'
  if (pathname.startsWith('/profile')) return 'profile'
  if (pathname === '/settings') return 'form'
  if (pathname === '/search') return 'search'
  return 'generic'
}

function Block({ className }: { className: string }) {
  return <Skeleton className={`island-shell rounded-xl ${className}`} />
}

function HeaderBar() {
  return (
    <div className="flex h-12 items-center border-b border-[var(--line)] px-4">
      <Skeleton className="h-4 w-32 rounded" />
    </div>
  )
}

/** Content-shaped placeholder shown while the silent auth refresh is pending. */
export default function BootSkeleton({ pathname, withRail = false }: BootSkeletonProps) {
  const shape = shapeFor(pathname)

  return (
    <div data-testid={`skeleton-${shape}`} aria-busy="true">
      <HeaderBar />
      <div className={`page-wrap space-y-6 pt-6 pb-8 ${withRail ? 'pl-64 pr-4' : 'px-4'}`}>
        {shape === 'feed' && (
          <>
            <Block className="h-32" />
            <Block className="h-48" />
            <Block className="h-48" />
            <Block className="h-48" />
          </>
        )}
        {shape === 'explore' && (
          <>
            <div className="flex gap-2">
              {[0, 1, 2, 3].map((n) => (
                <Skeleton key={n} className="h-8 w-24 rounded-full" />
              ))}
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2, 3, 4, 5].map((n) => (
                <Block key={n} className="h-40" />
              ))}
            </div>
          </>
        )}
        {shape === 'messages' && (
          <div className="grid gap-4 lg:grid-cols-[20rem_1fr]">
            <div className="space-y-3">
              {[0, 1, 2, 3].map((n) => (
                <Block key={n} className="h-16" />
              ))}
            </div>
            <Block className="hidden h-[60vh] lg:block" />
          </div>
        )}
        {shape === 'list' && (
          <div className="space-y-3">
            {[0, 1, 2, 3, 4].map((n) => (
              <Block key={n} className="h-14" />
            ))}
          </div>
        )}
        {shape === 'profile' && (
          <>
            <Block className="h-32" />
            <Block className="h-40" />
            <Block className="h-48" />
            <Block className="h-48" />
          </>
        )}
        {shape === 'form' && <Block className="h-64" />}
        {shape === 'search' && (
          <>
            <Skeleton className="h-10 rounded-full" />
            <div className="space-y-3">
              {[0, 1, 2, 3].map((n) => (
                <Block key={n} className="h-14" />
              ))}
            </div>
          </>
        )}
        {shape === 'generic' && (
          <>
            <Block className="h-24" />
            <Block className="h-24" />
            <Block className="h-24" />
          </>
        )}
      </div>
    </div>
  )
}
