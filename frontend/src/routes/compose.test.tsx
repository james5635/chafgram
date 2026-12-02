import { MockedProvider } from '@apollo/client/testing/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentProps, ReactNode } from 'react'
import { CreatePostDocument, MeDocument } from '../generated/graphql'

const { navigate, uploadMedia } = vi.hoisted(() => ({ navigate: vi.fn(), uploadMedia: vi.fn() }))
vi.mock('@/lib/media-upload-client', () => ({ uploadMedia }))

vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>()
  return {
    ...actual,
    createFileRoute: (_path: string) => (config: unknown) => config,
    useLocation: () => ({ pathname: '/compose' }),
    useParams: () => ({ username: 'rojame' }),
    useNavigate: () => navigate,
    Link: ({
      to,
      params,
      children,
      activeProps: _activeProps,
      ...rest
    }: {
      to: string
      params?: Record<string, string>
      children: ReactNode
      activeProps?: unknown
      [key: string]: unknown
    }) => {
      let href = String(to)
      for (const [key, value] of Object.entries(params ?? {})) {
        href = href.replace(`$${key}`, String(value)).replace(`:${key}`, String(value))
      }
      return <a href={href} {...rest}>{children}</a>
    },
  }
})

import { Compose } from './compose'

const MEMBER = {
  __typename: 'Member' as const,
  id: '1',
  username: 'rojame',
  displayName: 'Rojame',
  bio: 'Software Engineer',
  avatarMediaId: null,
  role: 'MEMBER',
  status: 'ACTIVE',
  followerCount: 128,
  followingCount: 320,
  isFollowing: false,
}

const mocks = [
  { request: { query: MeDocument }, result: { data: { me: MEMBER } } },
  {
    request: { query: CreatePostDocument, variables: { type: 'NOTE', body: 'Fresh post', mediaIds: null, visibility: 'PUBLIC' } },
    result: {
      data: {
        createPost: {
          __typename: 'Post',
          id: 'p2',
          type: 'NOTE',
          visibility: 'PUBLIC',
          body: 'Fresh post',
          createdAt: '2026-11-21T10:10:00Z',
          author: { id: '1', username: 'rojame', displayName: 'Rojame' },
        },
      },
    },
  },
]

type ScreenMocks = ComponentProps<typeof MockedProvider>['mocks']

function renderScreen(ui: ReactNode, screenMocks: ScreenMocks = mocks) {
  return render(
    <MockedProvider mocks={screenMocks} mockLinkDefaultOptions={{ delay: 0 }}>
      {ui}
    </MockedProvider>,
  )
}

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((res) => { resolve = res })
  return { promise, resolve }
}

beforeEach(() => {
  navigate.mockClear()
})

describe('Compose screen', () => {
  it('renders the editor, chips, and upload area', () => {
    renderScreen(<Compose />)

    expect(screen.getByRole('heading', { name: 'Create Post' })).toBeInTheDocument()
    expect(screen.getByPlaceholderText("What's on your mind?")).toBeInTheDocument()
    for (const chip of ['Photo', 'Video', 'Feeling', 'Poll']) {
      expect(screen.getByText(chip)).toBeInTheDocument()
    }
    expect(screen.getByText('Upload Image')).toBeInTheDocument()
    expect(screen.getByText('or drag and drop')).toBeInTheDocument()
  })

  it('renders the action bar', () => {
    renderScreen(<Compose />)
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Post' })).toBeInTheDocument()
  })

  it('publishes the composed post and returns to the feed', async () => {
    const user = userEvent.setup()
    renderScreen(<Compose />)

    await user.type(screen.getByPlaceholderText("What's on your mind?"), 'Fresh post')
    await user.click(screen.getByRole('button', { name: 'Post' }))

    expect(await screen.findByRole('heading', { name: 'Create Post' })).toBeInTheDocument()
  })

  it('shows Posting… while publishing and ignores a second rapid Post click', async () => {
    const createPostResult = vi.fn(() => ({
      data: {
        createPost: {
          __typename: 'Post' as const,
          id: 'p2',
          type: 'NOTE' as const,
          visibility: 'PUBLIC' as const,
          body: 'Fresh post',
          createdAt: '2026-11-21T10:10:00Z',
          author: { id: '1', username: 'rojame', displayName: 'Rojame' },
        },
      },
    }))
    const slowMocks = [
      mocks[0],
      {
        request: {
          query: CreatePostDocument,
          variables: { type: 'NOTE', body: 'Fresh post', mediaIds: null, visibility: 'PUBLIC' },
        },
        result: createPostResult,
        delay: 250,
        maxUsageCount: 5,
      },
    ]
    const user = userEvent.setup()
    renderScreen(<Compose />, slowMocks)

    await user.type(screen.getByPlaceholderText("What's on your mind?"), 'Fresh post')
    const postButton = screen.getByRole('button', { name: 'Post' })
    fireEvent.click(postButton)
    fireEvent.click(postButton)

    expect(createPostResult).not.toHaveBeenCalled()
    const status = screen.getByRole('status')
    expect(status).toHaveTextContent('Posting…')
    const region = postButton.closest('[aria-busy="true"]')
    expect(region).not.toBeNull()
    expect(region).toHaveClass('relative')
    expect(region).not.toContainElement(status)
    expect(status.closest('[aria-busy]')).toBeNull()
    expect(status.closest('[inert]')).toBeNull()

    const inertContent = postButton.closest('[inert]')
    expect(inertContent).not.toBeNull()
    expect(inertContent).toContainElement(screen.getByPlaceholderText("What's on your mind?"))
    expect(inertContent).not.toContainElement(status)
    expect(postButton).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Photo' })).toBeDisabled()
    expect(screen.getByRole('button', { name: /Upload Image/ })).toBeDisabled()

    await waitFor(() => expect(createPostResult).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(navigate).toHaveBeenCalledWith({ to: '/' }))
    await waitFor(() => expect(screen.getByRole('status')).toBeEmptyDOMElement())
  })

  it('shows file progress before the post-creation overlay and removes progress on success', async () => {
    uploadMedia.mockReset()
    const upload = deferred<{ id: string; kind: string; status: string }>()
    uploadMedia.mockImplementation((_file, { onProgress }) => {
      onProgress({ loaded: 5, total: 10, percentage: 50 })
      return upload.promise
    })
    const postMock = {
      request: {
        query: CreatePostDocument,
        variables: { type: 'PHOTO', body: 'Caption', mediaIds: ['media-1'], visibility: 'PUBLIC' },
      },
      result: {
        data: {
          createPost: {
            __typename: 'Post', id: 'photo-post', type: 'PHOTO', visibility: 'PUBLIC', body: 'Caption',
            createdAt: '2026-11-21T10:10:00Z',
            author: { id: '1', username: 'rojame', displayName: 'Rojame' },
          },
        },
      },
      delay: 250,
    }
    const user = userEvent.setup()
    const { container } = renderScreen(<Compose />, [mocks[0], postMock])
    const file = new File(['photo bytes'], 'photo.png', { type: 'image/png' })
    fireEvent.change(screen.getByLabelText('Upload media'), { target: { files: [file] } })
    await user.type(screen.getByPlaceholderText("What's on your mind?"), 'Caption')
    await user.click(screen.getByRole('button', { name: 'Post' }))

    expect(screen.getByRole('progressbar', { name: 'Uploading photo.png' })).toHaveAttribute('aria-valuenow', '50')
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
    expect(container.querySelector('[aria-busy="true"]')).toBeNull()

    await act(async () => upload.resolve({ id: 'media-1', kind: 'image', status: 'ready' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Posting…')
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull()
    await waitFor(() => expect(navigate).toHaveBeenCalledWith({ to: '/' }))
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
  })

  it('keeps the caption and selected file when upload fails', async () => {
    uploadMedia.mockReset().mockRejectedValue(new Error('Media upload failed'))
    const user = userEvent.setup()
    renderScreen(<Compose />)
    const file = new File(['bad bytes'], 'broken.png', { type: 'image/png' })
    fireEvent.change(screen.getByLabelText('Upload media'), { target: { files: [file] } })
    await user.type(screen.getByPlaceholderText("What's on your mind?"), 'Keep this caption')
    await user.click(screen.getByRole('button', { name: 'Post' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Media upload failed')
    expect(screen.getByPlaceholderText("What's on your mind?")).toHaveValue('Keep this caption')
    expect(screen.getByRole('button', { name: /broken.png/ })).toBeInTheDocument()
    expect(navigate).not.toHaveBeenCalled()
  })

  it('aborts an upload when the compose screen unmounts', async () => {
    uploadMedia.mockReset()
    let uploadSignal: AbortSignal | undefined
    uploadMedia.mockImplementation((_file, { signal }) => {
      uploadSignal = signal
      return new Promise(() => {})
    })
    const user = userEvent.setup()
    const { unmount } = renderScreen(<Compose />)
    fireEvent.change(screen.getByLabelText('Upload media'), {
      target: { files: [new File(['bytes'], 'pending.png')] },
    })
    await user.click(screen.getByRole('button', { name: 'Post' }))

    unmount()

    expect(uploadSignal?.aborted).toBe(true)
  })

  it('publishes a private post selected on the compose screen', async () => {
    uploadMedia.mockReset()
    const privateMock = {
      request: {
        query: CreatePostDocument,
        variables: {
          type: 'NOTE',
          body: 'Private from compose',
          mediaIds: null,
          visibility: 'PRIVATE',
        },
      },
      result: {
        data: {
          createPost: {
            __typename: 'Post',
            id: 'p3',
            type: 'NOTE',
            visibility: 'PRIVATE',
            body: 'Private from compose',
            createdAt: '2026-11-21T10:10:00Z',
            author: { id: '1', username: 'rojame', displayName: 'Rojame' },
          },
        },
      },
    }
    const user = userEvent.setup()
    renderScreen(<Compose />, [mocks[0], privateMock])

    await user.type(screen.getByPlaceholderText("What's on your mind?"), 'Private from compose')
    await user.click(screen.getByRole('button', { name: 'Private' }))
    await user.click(screen.getByRole('button', { name: 'Post' }))

    await waitFor(() => expect(navigate).toHaveBeenCalledWith({ to: '/' }))
  })
})
