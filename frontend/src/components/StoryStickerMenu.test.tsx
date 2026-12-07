import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MockedProvider } from '@apollo/client/testing/react'
import { I18nProvider } from '../i18n'
import { serializeOverlay } from '../lib/story-overlays'
import { useStoryEditor } from '../hooks/useStoryEditor'
import { SearchMembersDocument } from '../generated/graphql'
import StoryStickerMenu from './StoryStickerMenu'

const MEMBER = {
  __typename: 'Member' as const,
  id: '5',
  username: 'maya',
  displayName: 'Maya',
  bio: null,
  avatarMediaId: null,
  avatarUrl: null,
  isFollowing: false,
}

function renderMenu(mocks: unknown[] = []) {
  function Harness() {
    const editor = useStoryEditor()
    return (
      <I18nProvider>
        <StoryStickerMenu editor={editor} />
        <output data-testid="json">{serializeOverlay(editor.overlay)}</output>
      </I18nProvider>
    )
  }
  return render(<MockedProvider mocks={mocks as never}><Harness /></MockedProvider>)
}

describe('StoryStickerMenu', () => {
  it('adds a location and a hashtag from their inputs', () => {
    renderMenu()

    fireEvent.click(screen.getByRole('button', { name: 'Location' }))
    fireEvent.change(screen.getByLabelText('Location name'), { target: { value: 'Berlin' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add sticker' }))
    expect(screen.getByTestId('json')).toHaveTextContent('Berlin')

    fireEvent.click(screen.getByRole('button', { name: 'Hashtag' }))
    fireEvent.change(screen.getByLabelText('Hashtag name'), { target: { value: 'launch' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add sticker' }))
    expect(screen.getByTestId('json')).toHaveTextContent('#launch')
  })

  it('searches members and adds a mention', async () => {
    renderMenu([{
      request: { query: SearchMembersDocument, variables: { query: 'ma', first: 20 } },
      result: { data: { searchMembers: [MEMBER] } },
    }])

    fireEvent.click(screen.getByRole('button', { name: 'Mention' }))
    fireEvent.change(screen.getByLabelText('Search members'), { target: { value: 'ma' } })
    fireEvent.click(await screen.findByRole('button', { name: 'Maya' }))

    expect(screen.getByTestId('json')).toHaveTextContent('"username":"maya"')
  })
})
