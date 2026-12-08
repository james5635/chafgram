import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MockedProvider } from '@apollo/client/testing/react'
import { SearchMembersDocument } from '../generated/graphql'
import { I18nProvider } from '../i18n'
import StoryAudiencePickerSheet from './StoryAudiencePickerSheet'

const MAYA = {
  __typename: 'Member' as const,
  id: '2',
  username: 'maya',
  displayName: 'Maya',
  bio: null,
  avatarMediaId: null,
  avatarUrl: null,
  isFollowing: false,
}

describe('StoryAudiencePickerSheet', () => {
  it('selects members from the search', async () => {
    const onSelectedChange = vi.fn()
    render(
      <MockedProvider mocks={[{
        request: { query: SearchMembersDocument, variables: { query: 'ma', first: 20 } },
        result: { data: { searchMembers: [MAYA] } },
      }]}>
        <I18nProvider>
          <StoryAudiencePickerSheet open onOpenChange={vi.fn()} selected={[]} onSelectedChange={onSelectedChange} />
        </I18nProvider>
      </MockedProvider>,
    )

    fireEvent.change(screen.getByLabelText('Search members'), { target: { value: 'ma' } })
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Maya' }))

    expect(onSelectedChange).toHaveBeenCalledWith([{ id: '2', username: 'maya', displayName: 'Maya' }])
  })

  it('removes a selected chip', () => {
    const onSelectedChange = vi.fn()
    render(
      <MockedProvider mocks={[]}>
        <I18nProvider>
          <StoryAudiencePickerSheet
            open
            onOpenChange={vi.fn()}
            selected={[{ id: '2', username: 'maya', displayName: 'Maya' }]}
            onSelectedChange={onSelectedChange}
          />
        </I18nProvider>
      </MockedProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Remove Maya' }))

    expect(onSelectedChange).toHaveBeenCalledWith([])
  })
})
