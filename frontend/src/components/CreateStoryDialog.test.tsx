import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MockedProvider } from '@apollo/client/testing/react'
import { CloseFriendsDocument, CreateStoryDocument, SearchMembersDocument } from '../generated/graphql'
import { I18nProvider } from '../i18n'
import { emptyOverlay, serializeOverlay } from '../lib/story-overlays'
import CreateStoryDialog from './CreateStoryDialog'

const { uploadMedia, waitForMediaReady, saveStoryToDevice } = vi.hoisted(() => ({
  uploadMedia: vi.fn(),
  waitForMediaReady: vi.fn(),
  saveStoryToDevice: vi.fn(),
}))
vi.mock('../lib/media-upload-client', () => ({ uploadMedia }))
vi.mock('../lib/media-readiness', () => ({ waitForMediaReady }))
vi.mock('../lib/save-story', () => ({ saveStoryToDevice }))

const EMPTY_OVERLAYS = serializeOverlay(emptyOverlay())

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

const createMock = (mediaId: string, audience: string) => ({
  request: { query: CreateStoryDocument, variables: { mediaId, audience, overlays: EMPTY_OVERLAYS } },
  result: { data: { createStory: { __typename: 'Story', id: 's1' } } },
})

const createFailure = (mediaId: string) => ({
  request: { query: CreateStoryDocument, variables: { mediaId, audience: 'FOLLOWERS', overlays: EMPTY_OVERLAYS } },
  error: new Error('offline'),
})

function file(name: string) {
  return new File(['0123456789'], name, { type: 'image/png' })
}

function renderDialog(mocks: unknown[] = [], onOpenChange = vi.fn()) {
  render(
    <MockedProvider mocks={mocks as never}>
      <I18nProvider>
        <CreateStoryDialog open onOpenChange={onOpenChange} />
      </I18nProvider>
    </MockedProvider>,
  )
  return { onOpenChange }
}

function choose(name: string) {
  fireEvent.change(screen.getByLabelText('Choose a photo or video'), {
    target: { files: [file(name)] },
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  waitForMediaReady.mockResolvedValue(undefined)
  saveStoryToDevice.mockResolvedValue(undefined)
  URL.createObjectURL = vi.fn(() => 'blob:preview')
  URL.revokeObjectURL = vi.fn()
})

describe('CreateStoryDialog', () => {
  it('uploads the selected file then posts one story', async () => {
    uploadMedia.mockResolvedValueOnce({ id: 11 })
    const { onOpenChange } = renderDialog([createMock('11', 'FOLLOWERS')])

    choose('a.png')
    fireEvent.click(screen.getByRole('button', { name: 'Share to story' }))

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
    expect(uploadMedia).toHaveBeenCalledTimes(1)
  })

  it('keeps the popup fixed so opening it cannot scroll the feed', () => {
    renderDialog()

    // A `relative` override here turned the popup into a normal block at the
    // end of the document, and focusing it scrolled the feed to the bottom.
    const popup = document.querySelector('[data-slot="dialog-content"]')
    expect(popup).not.toBeNull()
    expect(popup?.className).toContain('fixed')
    expect(popup?.className).not.toContain(' relative')
  })

  it('replaces the selection when another file is chosen', () => {
    renderDialog()

    choose('a.png')
    choose('b.png')

    expect(screen.getByRole('button', { name: 'Remove b.png' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Remove a.png' })).not.toBeInTheDocument()
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:preview')
  })

  it('posts with the only-me audience when selected', async () => {
    uploadMedia.mockResolvedValueOnce({ id: 21 })
    const { onOpenChange } = renderDialog([createMock('21', 'ONLY_ME')])

    choose('a.png')
    fireEvent.click(screen.getByRole('button', { name: 'Only me' }))
    fireEvent.click(screen.getByRole('button', { name: 'Share to story' }))

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
  })

  it('shows an upload error and posts nothing', async () => {
    uploadMedia.mockRejectedValueOnce(new Error('offline'))
    const { onOpenChange } = renderDialog()

    choose('a.png')
    fireEvent.click(screen.getByRole('button', { name: 'Share to story' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not upload your media. Try again.')
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it('keeps the selection after a create failure so a retry is possible', async () => {
    uploadMedia.mockResolvedValueOnce({ id: 51 })
    const { onOpenChange } = renderDialog([createFailure('51')])

    choose('a.png')
    fireEvent.click(screen.getByRole('button', { name: 'Share to story' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not share your story. Try again.')
    expect(onOpenChange).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Remove a.png' })).toBeInTheDocument()
  })

  it('waits for a processing video before creating its story', async () => {
    uploadMedia.mockResolvedValueOnce({ id: 41, kind: 'video', status: 'processing' })
    const { onOpenChange } = renderDialog([createMock('41', 'FOLLOWERS')])

    choose('clip.mp4')
    fireEvent.click(screen.getByRole('button', { name: 'Share to story' }))

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
    expect(waitForMediaReady).toHaveBeenCalledWith(expect.any(Function), '41')
  })

  it('clears the overlay when the media changes', () => {
    renderDialog()
    choose('a.png')
    fireEvent.click(screen.getByRole('button', { name: 'Text' }))
    fireEvent.click(screen.getByRole('button', { name: 'Add text' }))
    expect(screen.getByLabelText('Story text')).toBeInTheDocument()

    choose('b.png')

    expect(screen.queryByLabelText('Story text')).not.toBeInTheDocument()
  })

  it('posts a custom audience with the chosen members', async () => {
    uploadMedia.mockResolvedValueOnce({ id: 61 })
    const { onOpenChange } = renderDialog([
      {
        request: { query: SearchMembersDocument, variables: { query: 'ma', first: 20 } },
        result: { data: { searchMembers: [MAYA] } },
      },
      {
        request: {
          query: CreateStoryDocument,
          variables: { mediaId: '61', audience: 'CUSTOM', overlays: EMPTY_OVERLAYS, audienceMemberIds: ['2'] },
        },
        result: { data: { createStory: { __typename: 'Story', id: 's1' } } },
      },
    ])
    choose('a.png')
    fireEvent.click(screen.getByRole('button', { name: 'Custom' }))
    fireEvent.click(screen.getByRole('button', { name: 'Choose members' }))
    fireEvent.change(screen.getByLabelText('Search members'), { target: { value: 'ma' } })
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Maya' }))
    fireEvent.click(screen.getByRole('button', { name: 'Done' }))
    fireEvent.click(screen.getByRole('button', { name: 'Share to story' }))

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
  })

  it('disables sharing when the close friends list is empty', async () => {
    renderDialog([{ request: { query: CloseFriendsDocument }, result: { data: { closeFriends: [] } } }])
    choose('a.png')
    fireEvent.click(screen.getByRole('button', { name: 'Close friends' }))

    expect(await screen.findByText('Add someone to Close Friends first.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Share to story' })).toBeDisabled()
  })

  it('allows close friends sharing when the list has members', async () => {
    uploadMedia.mockResolvedValueOnce({ id: 71 })
    const { onOpenChange } = renderDialog([
      { request: { query: CloseFriendsDocument }, result: { data: { closeFriends: [MAYA] } } },
      {
        request: {
          query: CreateStoryDocument,
          variables: { mediaId: '71', audience: 'CLOSE_FRIENDS', overlays: EMPTY_OVERLAYS },
        },
        result: { data: { createStory: { __typename: 'Story', id: 's1' } } },
      },
    ])
    choose('a.png')
    fireEvent.click(screen.getByRole('button', { name: 'Close friends' }))

    await waitFor(() => expect(screen.getByRole('button', { name: 'Share to story' })).toBeEnabled())
    fireEvent.click(screen.getByRole('button', { name: 'Share to story' }))
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
  })

  it('shows real upload progress while a file transfers', async () => {
    uploadMedia.mockImplementationOnce((_file, { onProgress }) => {
      onProgress({ loaded: 5, total: 10, percentage: 50 })
      return new Promise(() => {})
    })
    renderDialog()

    choose('a.png')
    fireEvent.click(screen.getByRole('button', { name: 'Share to story' }))

    expect(await screen.findByRole('progressbar')).toBeInTheDocument()
    expect(screen.getByText('50%')).toBeInTheDocument()
  })

  it('picks from the camera input', () => {
    renderDialog()
    const camera = screen.getByLabelText('Take a photo or video')
    expect(camera).toHaveAttribute('capture', 'environment')

    fireEvent.change(camera, { target: { files: [file('camera.png')] } })
    expect(screen.getByRole('button', { name: 'Remove camera.png' })).toBeInTheDocument()
  })

  it('saves the composed story to the device', async () => {
    renderDialog()
    choose('a.png')

    fireEvent.click(screen.getByRole('button', { name: 'Save to device' }))

    await waitFor(() => expect(saveStoryToDevice).toHaveBeenCalledWith(
      expect.objectContaining({ fileName: 'a.png', mimeType: 'image/png' }),
    ))
  })

  it('marks the dialog busy, inert and announces the action while sharing', async () => {
    uploadMedia.mockImplementation(() => new Promise(() => {}))
    renderDialog()

    choose('a.png')
    fireEvent.click(screen.getByRole('button', { name: 'Share to story' }))

    await waitFor(() => expect(document.querySelector('[aria-busy="true"]')).toBeInTheDocument())
    const busyRegion = document.querySelector('[aria-busy="true"]')!
    expect(busyRegion.querySelector('[inert]')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Sharing…')
  })
})
