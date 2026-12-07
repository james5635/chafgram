import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MockedProvider } from '@apollo/client/testing/react'
import { CreateStoryDocument } from '../generated/graphql'
import { I18nProvider } from '../i18n'
import CreateStoryDialog from './CreateStoryDialog'

const { uploadMedia, waitForMediaReady } = vi.hoisted(() => ({
  uploadMedia: vi.fn(),
  waitForMediaReady: vi.fn(),
}))
vi.mock('../lib/media-upload-client', () => ({ uploadMedia }))
vi.mock('../lib/media-readiness', () => ({ waitForMediaReady }))

const createMock = (mediaId: string, caption: string | null, audience: string) => ({
  request: { query: CreateStoryDocument, variables: { mediaId, caption, audience } },
  result: { data: { createStory: { __typename: 'Story', id: 's1' } } },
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

beforeEach(() => {
  vi.clearAllMocks()
  waitForMediaReady.mockResolvedValue(undefined)
  URL.createObjectURL = vi.fn(() => 'blob:preview')
  URL.revokeObjectURL = vi.fn()
})

describe('CreateStoryDialog', () => {
  it('uploads each file then posts one story per media', async () => {
    uploadMedia.mockResolvedValueOnce({ id: 11 }).mockResolvedValueOnce({ id: 12 })
    const { onOpenChange } = renderDialog([
      createMock('11', 'Trip', 'FOLLOWERS'),
      createMock('12', 'Trip', 'FOLLOWERS'),
    ])

    fireEvent.change(screen.getByLabelText('Choose photos or videos'), {
      target: { files: [file('a.png'), file('b.png')] },
    })
    fireEvent.change(screen.getByLabelText('Caption'), { target: { value: 'Trip' } })
    fireEvent.click(screen.getByRole('button', { name: 'Share to story' }))

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
    expect(uploadMedia).toHaveBeenCalledTimes(2)
  })

  it('posts with the only-me audience when selected', async () => {
    uploadMedia.mockResolvedValueOnce({ id: 21 })
    const { onOpenChange } = renderDialog([createMock('21', null, 'ONLY_ME')])

    fireEvent.change(screen.getByLabelText('Choose photos or videos'), {
      target: { files: [file('a.png')] },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Only me' }))
    fireEvent.click(screen.getByRole('button', { name: 'Share to story' }))

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
  })

  it('shows an upload error and posts nothing', async () => {
    uploadMedia.mockRejectedValueOnce(new Error('offline'))
    const { onOpenChange } = renderDialog()

    fireEvent.change(screen.getByLabelText('Choose photos or videos'), {
      target: { files: [file('a.png')] },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Share to story' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not upload your media. Try again.')
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it('keeps only the unposted files after a partial create failure', async () => {
    uploadMedia.mockResolvedValueOnce({ id: 31 }).mockResolvedValueOnce({ id: 32 })
    const { onOpenChange } = renderDialog([createMock('31', null, 'FOLLOWERS')])

    fireEvent.change(screen.getByLabelText('Choose photos or videos'), {
      target: { files: [file('a.png'), file('b.png')] },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Share to story' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not share your story. Try again.')
    expect(onOpenChange).not.toHaveBeenCalled()
    expect(screen.getAllByRole('button', { name: /^Remove / })).toHaveLength(1)
  })

  it('waits for a processing video before creating its story', async () => {
    uploadMedia.mockResolvedValueOnce({ id: 41, kind: 'video', status: 'processing' })
    const { onOpenChange } = renderDialog([createMock('41', null, 'FOLLOWERS')])

    fireEvent.change(screen.getByLabelText('Choose photos or videos'), {
      target: { files: [file('clip.mp4')] },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Share to story' }))

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
    expect(waitForMediaReady).toHaveBeenCalledWith(expect.any(Function), '41')
  })

  it('shows real upload progress while a file transfers', async () => {
    uploadMedia.mockImplementationOnce((_file, { onProgress }) => {
      onProgress({ loaded: 5, total: 10, percentage: 50 })
      return new Promise(() => {})
    })
    renderDialog()

    fireEvent.change(screen.getByLabelText('Choose photos or videos'), {
      target: { files: [file('a.png')] },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Share to story' }))

    expect(await screen.findByRole('progressbar')).toBeInTheDocument()
    expect(screen.getByText('50%')).toBeInTheDocument()
  })

  it('marks the dialog busy, inert and announces the action while sharing', async () => {
    uploadMedia.mockImplementation(() => new Promise(() => {}))
    renderDialog()

    fireEvent.change(screen.getByLabelText('Choose photos or videos'), {
      target: { files: [file('a.png')] },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Share to story' }))

    await waitFor(() => expect(document.querySelector('[aria-busy="true"]')).toBeInTheDocument())
    const busyRegion = document.querySelector('[aria-busy="true"]')!
    expect(busyRegion.querySelector('[inert]')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Sharing…')
  })
})
