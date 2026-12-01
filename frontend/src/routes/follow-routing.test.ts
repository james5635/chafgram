import { describe, expect, it } from 'vitest'
import { routeTree } from '../routeTree.gen'

const routeIds = () =>
  Object.values((routeTree as unknown as { children: Record<string, { options: { path: string } }> }).children)
    .map((route) => route.options.path)

describe('follow list routing', () => {
  it('renders follower/following lists as top-level routes, not children of the profile route', () => {
    expect(routeIds()).toContain('/profile/$username/followers')
    expect(routeIds()).toContain('/profile/$username/following')
  })
})
