import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MockedProvider } from '@apollo/client/testing/react'
import {
  AddStoryToHighlightDocument,
  HighlightsDocument,
} from '../generated/graphql'
import { I18nProvider } from '../i18n'
import AddToHighlightDialog from './AddToHighlightDialog'

const HIGHLIGHT = {
  __typename: 'Highlight' as const,
  id: 'h1',
  title: 'Trip',
  coverUrl: null,
  coverKind: null,
  coverMediaId: null,
  coverStoryId: null,
  storyCount: 1,
  createdAt: '2026-12-08T10:00:00Z',
}

describe('AddToHighlightDialog', () => {
  it('adds to an existing highlight and warns about the audience', async () => {
    const onOpenChange = vi.fn()
    render(
      <MockedProvider mocks={[
        { request: { query: HighlightsDocument, variables: { username: 'alice' } }, result: { data: { highlights: [HIGHLIGHT] } } },
        {
          request: { query: AddStoryToHighlightDocument, variables: { highlightId: 'h1', storyId: 's1' } },
          result: { data: { addStoryToHighlight: { __typename: 'Highlight', id: 'h1', title: 'Trip' } } },
        },
      ]}>
        <I18nProvider>
          <AddToHighlightDialog storyId="s1" username="alice" open onOpenChange={onOpenChange} />
        </I18nProvider>
      </MockedProvider>,
    )

    expect(await screen.findByText(/Anyone who can see your profile/)).toBeInTheDocument()
    fireEvent.click(await screen.findByRole('button', { name: 'Trip' }))
    fireEvent.click(screen.getByRole('button', { name: 'Add' }))

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
  })
})
