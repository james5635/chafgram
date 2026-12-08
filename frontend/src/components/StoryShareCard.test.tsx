import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MockedProvider } from '@apollo/client/testing/react'
import { I18nProvider } from '../i18n'
import StoryShareCard from './StoryShareCard'

vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>()
  return {
    ...actual,
    Link: ({ to, params, children }: Record<string, any>) => {
      let href = String(to)
      if (params) {
        for (const [key, value] of Object.entries(params)) {
          href = href.replace(`$${key}`, String(value)).replace(`:${key}`, String(value))
        }
      }
      return <a href={href}>{children}</a>
    },
  }
})

const memberFixture = {
  __typename: 'Member' as const,
  id: '1',
  username: 'alice',
  displayName: 'Alice',
  avatarMediaId: null,
  avatarUrl: null,
}

const story = (expired: boolean) => ({
  __typename: 'SharedStory' as const,
  id: 's1',
  author: memberFixture,
  expired,
})

describe('StoryShareCard', () => {
  it('links a live story and marks an expired one', () => {
    const wrap = (expired: boolean) => (
      <MockedProvider mocks={[]}>
        <I18nProvider><StoryShareCard story={story(expired)} /></I18nProvider>
      </MockedProvider>
    )
    const { rerender } = render(wrap(false))
    expect(screen.getByRole('link', { name: /View story/ })).toHaveAttribute('href', '/story/s1')

    rerender(wrap(true))
    expect(screen.queryByRole('link', { name: /View story/ })).not.toBeInTheDocument()
    expect(screen.getByText('Story expired')).toBeInTheDocument()
  })
})
