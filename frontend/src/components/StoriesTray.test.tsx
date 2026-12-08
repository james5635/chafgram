import { MockedProvider } from '@apollo/client/testing/react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { I18nProvider } from '../i18n'
import { StoryTrayDocument } from '../generated/graphql'
import StoriesTray from './StoriesTray'

vi.mock('./StoryViewer', () => ({
  default: ({ groups, initialGroup }: { groups: { member: { username: string } }[]; initialGroup: number }) => (
    <div data-testid="viewer">{groups[initialGroup].member.username}</div>
  ),
}))
vi.mock('./CreateStoryDialog', () => ({
  default: ({ open }: { open: boolean }) => (open ? <div data-testid="create" /> : null),
}))

const member = (id: string, username: string, displayName: string) => ({
  __typename: 'Member' as const,
  id,
  username,
  displayName,
  avatarMediaId: null,
  avatarUrl: null,
})

const story = (id: string, author: ReturnType<typeof member>, viewed: boolean) => ({
  __typename: 'Story' as const,
  id,
  mediaId: 'm1',
  mediaUrl: '/api/media/1',
  mediaKind: 'image',
  createdAt: '2026-12-07T10:00:00Z',
  expiresAt: '2026-12-08T10:00:00Z',
  viewed,
  myReaction: null,
  overlays: null,
  author,
})

const TRAY = {
  request: { query: StoryTrayDocument },
  result: {
    data: {
      storyTray: [
        { __typename: 'StoryGroup', member: member('1', 'alice', 'Alice'), hasUnseen: true, isSelf: true, stories: [story('s1', member('1', 'alice', 'Alice'), false)] },
        { __typename: 'StoryGroup', member: member('2', 'bob', 'Bob'), hasUnseen: true, isSelf: false, stories: [story('s2', member('2', 'bob', 'Bob'), false)] },
        { __typename: 'StoryGroup', member: member('3', 'carol', 'Carol'), hasUnseen: false, isSelf: false, stories: [story('s3', member('3', 'carol', 'Carol'), true)] },
      ],
    },
  },
}

function renderTray(mocks: unknown[] = [TRAY]) {
  return render(
    <MockedProvider mocks={mocks as never}>
      <I18nProvider>
        <StoriesTray />
      </I18nProvider>
    </MockedProvider>,
  )
}

describe('StoriesTray', () => {
  it('renders unseen and viewed rings', async () => {
    renderTray()

    expect(await screen.findByText('Bob')).toBeInTheDocument()
    expect(screen.getByText('Carol')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: "Open Bob's story" }))
      .toHaveClass('bg-[linear-gradient(135deg,var(--brand),var(--lagoon))]')
    expect(screen.getByRole('button', { name: "Open Carol's story" }))
      .toHaveClass('bg-[var(--line)]')
  })

  it('opens the viewer for a tapped ring and creation from the plus', async () => {
    renderTray()

    fireEvent.click(await screen.findByRole('button', { name: "Open Bob's story" }))
    expect(screen.getByTestId('viewer')).toHaveTextContent('bob')

    fireEvent.click(screen.getByRole('button', { name: 'Create a story' }))
    expect(screen.getByTestId('create')).toBeInTheDocument()
  })

  it('shows the empty state', async () => {
    renderTray([{ request: { query: StoryTrayDocument }, result: { data: { storyTray: [] } } }])

    expect(await screen.findByText('No stories yet. Be the first to share!')).toBeInTheDocument()
  })
})
