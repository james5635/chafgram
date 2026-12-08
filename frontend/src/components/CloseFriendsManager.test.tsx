import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MockedProvider } from '@apollo/client/testing/react'
import {
  AddCloseFriendDocument,
  CloseFriendsDocument,
  RemoveCloseFriendDocument,
  SearchMembersDocument,
} from '../generated/graphql'
import { I18nProvider } from '../i18n'
import CloseFriendsManager from './CloseFriendsManager'

const MAYA = {
  __typename: 'Member' as const,
  id: '2',
  username: 'maya',
  displayName: 'Maya',
  avatarMediaId: null,
  avatarUrl: null,
}

const SARA = {
  __typename: 'Member' as const,
  id: '3',
  username: 'sara',
  displayName: 'Sara',
  bio: null,
  avatarMediaId: null,
  avatarUrl: null,
  isFollowing: false,
}

describe('CloseFriendsManager', () => {
  it('lists, searches and removes close friends', async () => {
    render(
      <MockedProvider mocks={[
        { request: { query: CloseFriendsDocument }, result: { data: { closeFriends: [MAYA] } } },
        {
          request: { query: SearchMembersDocument, variables: { query: 'sa', first: 20 } },
          result: { data: { searchMembers: [SARA] } },
        },
        { request: { query: AddCloseFriendDocument, variables: { userId: '3' } }, result: { data: { addCloseFriend: true } } },
        { request: { query: RemoveCloseFriendDocument, variables: { userId: '2' } }, result: { data: { removeCloseFriend: true } } },
        // Refetches after add and remove, in consumption order.
        { request: { query: CloseFriendsDocument }, result: { data: { closeFriends: [MAYA, SARA] } } },
        { request: { query: CloseFriendsDocument }, result: { data: { closeFriends: [SARA] } } },
      ]}>
        <I18nProvider>
          <CloseFriendsManager />
        </I18nProvider>
      </MockedProvider>,
    )

    expect(await screen.findByText('Maya')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Search members'), { target: { value: 'sa' } })
    fireEvent.click(await screen.findByRole('button', { name: 'Add Sara' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Remove Maya' }))
  })
})
