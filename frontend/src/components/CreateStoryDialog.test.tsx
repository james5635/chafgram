import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MockedProvider } from '@apollo/client/testing/react'
import { CreateStoryDocument } from '../generated/graphql'
import { I18nProvider } from '../i18n'
import CreateStoryDialog from './CreateStoryDialog'

const { uploadMedia } = vi.hoisted(() => ({ uploadMedia: vi.fn() }))
vi.mock('../lib/media-upload-client', () => ({ uploadMedia }))

const createMock = (mediaId: string, caption: string | null, audience: string) => ({
  request: { query: CreateStoryDocument, variables: { mediaId, caption, audience } },
  result: { data: { createStory: { __typename: 'Story', id: 's1' } } },
})

function file(name: string) {
  return new File(['x'], name, { type: 'image/png' })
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
  URL.createObjectURL = vi.fn(() => 'blob:preview')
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
})
