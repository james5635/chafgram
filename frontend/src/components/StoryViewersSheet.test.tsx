import { ApolloLink, Observable } from '@apollo/client'
import { MockedProvider } from '@apollo/client/testing/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import { I18nProvider } from '../i18n'
import StoryViewersSheet from './StoryViewersSheet'

const memberFixture = {
  __typename: 'Member' as const,
  id: '1',
  username: 'alice',
  displayName: 'Alice',
  avatarMediaId: null,
  avatarUrl: null,
}

afterEach(() => {
  vi.useRealTimers()
})

describe('StoryViewersSheet', () => {
  it('renders viewers and refetches while open, then stops', async () => {
    vi.useFakeTimers()
    let calls = 0
    const link = new ApolloLink((operation) => new Observable((observer) => {
      if (operation.operationName === 'StoryViewers') calls++
      observer.next({
        data: operation.operationName === 'Me'
          ? { me: null }
          : {
              storyViewers: [
                { __typename: 'StoryViewer', member: memberFixture, viewedAt: '2026-12-07T10:00:00Z', reaction: 'LOVE' },
              ],
            },
      })
      observer.complete()
    }))

    const { unmount } = render(
      <MockedProvider link={link}>
        <I18nProvider>
          <StoryViewersSheet storyId="s1" open onOpenChange={vi.fn()} />
        </I18nProvider>
      </MockedProvider>,
    )

    await act(async () => { await Promise.resolve() })
    expect(screen.getByText('Alice')).toBeInTheDocument()
    expect(calls).toBe(1)

    await act(async () => { await vi.advanceTimersByTimeAsync(5000) })
    expect(calls).toBe(2)

    unmount()
    await act(async () => { await vi.advanceTimersByTimeAsync(5000) })
    expect(calls).toBe(2)
  })
})
