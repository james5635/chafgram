import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import BootSkeleton from './BootSkeleton'

const cases: Array<[string, string]> = [
  ['/', 'skeleton-feed'],
  ['/explore', 'skeleton-explore'],
  ['/messages', 'skeleton-messages'],
  ['/messages/1', 'skeleton-messages'],
  ['/notifications', 'skeleton-list'],
  ['/profile/alice', 'skeleton-profile'],
  ['/profile/alice/followers', 'skeleton-profile'],
  ['/compose', 'skeleton-generic'],
  ['/settings', 'skeleton-generic'],
  ['/search', 'skeleton-search'],
  ['/unknown', 'skeleton-generic'],
]

describe('BootSkeleton', () => {
  it.each(cases)('shows the %s shape', (pathname, testId) => {
    const { container } = render(<BootSkeleton pathname={pathname} />)

    expect(container.querySelector(`[data-testid="${testId}"]`)).not.toBeNull()
  })
})
