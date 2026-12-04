import { ApolloClient, ApolloLink, InMemoryCache, Observable } from '@apollo/client'
import { ApolloProvider } from '@apollo/client/react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { FollowDocument, UnfollowDocument } from '../generated/graphql'
import FollowButton from './FollowButton'

function renderButton(
  props: { isFollowing?: boolean; fail?: boolean; disabled?: boolean; onOptimisticChange?: (following: boolean) => void } = {},
) {
  const calls: string[] = []
  const link = new ApolloLink((operation) => {
    calls.push(operation.operationName ?? '')
    return new Observable((observer) => {
      if (props.fail) {
        observer.error(new Error('follow failed'))
      } else {
        observer.next({ data: { [operation.operationName ?? '']: true } })
      }
      observer.complete()
    })
  })
  const client = new ApolloClient({ link, cache: new InMemoryCache() })

  render(
    <ApolloProvider client={client}>
      <FollowButton
        userId="7"
        name="Bob"
        isFollowing={props.isFollowing ?? false}
        disabled={props.disabled ?? false}
        onOptimisticChange={props.onOptimisticChange}
      />
    </ApolloProvider>,
  )
  return calls
}

describe('FollowButton', () => {
  it('optimistically follows a member', async () => {
    const onOptimisticChange = vi.fn()
    const calls = renderButton({ onOptimisticChange })

    fireEvent.click(screen.getByRole('button', { name: 'Follow Bob' }))

    const button = screen.getByRole('button', { name: 'Unfollow Bob' })
    expect(button).toHaveAttribute('data-slot', 'button')
    expect(onOptimisticChange).toHaveBeenCalledWith(true)
    await waitFor(() => expect(calls).toEqual(['Follow']))
    expect(FollowDocument).toBeDefined()
    expect(UnfollowDocument).toBeDefined()
  })

  it('optimistically unfollows a member', async () => {
    const onOptimisticChange = vi.fn()
    const calls = renderButton({ isFollowing: true, onOptimisticChange })

    fireEvent.click(screen.getByRole('button', { name: 'Unfollow Bob' }))

    expect(screen.getByRole('button', { name: 'Follow Bob' })).toBeInTheDocument()
    expect(onOptimisticChange).toHaveBeenCalledWith(false)
    await waitFor(() => expect(calls).toEqual(['Unfollow']))
  })

  it('rolls back both button and callback when the mutation fails', async () => {
    const onOptimisticChange = vi.fn()
    renderButton({ fail: true, onOptimisticChange })

    fireEvent.click(screen.getByRole('button', { name: 'Follow Bob' }))

    await waitFor(() => expect(screen.getByRole('button', { name: 'Follow Bob' })).toBeInTheDocument())
    expect(onOptimisticChange).toHaveBeenNthCalledWith(1, true)
    expect(onOptimisticChange).toHaveBeenNthCalledWith(2, false)
  })

  it('fires exactly one mutation for rapid double clicks', async () => {
    const calls = renderButton()
    const button = screen.getByRole('button', { name: 'Follow Bob' })

    fireEvent.click(button)
    fireEvent.click(button)

    await waitFor(() => expect(calls).toHaveLength(1))
  })

  it('renders disabled and fires no mutation when disabled', () => {
    const calls = renderButton({ disabled: true })
    const button = screen.getByRole('button', { name: 'Follow Bob' })

    expect(button).toBeDisabled()
    fireEvent.click(button)

    expect(calls).toHaveLength(0)
  })
})
