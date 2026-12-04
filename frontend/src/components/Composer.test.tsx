import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest'
import { act, render, screen, fireEvent, waitFor } from '@testing-library/react'
import Composer from './Composer'
import { MockedProvider } from '@apollo/client/testing/react'
import { I18nProvider } from '../i18n'

const { uploadMedia } = vi.hoisted(() => ({ uploadMedia: vi.fn() }))
vi.mock('@/lib/media-upload-client', () => ({ uploadMedia }))

beforeAll(() => {
  Object.defineProperty(URL, 'createObjectURL', {
    configurable: true,
    value: () => 'blob:preview',
  })
  Object.defineProperty(URL, 'revokeObjectURL', {
    configurable: true,
    value: () => undefined,
  })
})

const MEMBER = { name: 'Dara', username: 'dara', initials: 'DR' }

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((res) => {
    resolve = res
  })
  return { promise, resolve }
}

beforeEach(() => localStorage.clear())

describe('Composer', () => {
  it('renders the composer with a solid Post button', () => {
    render(<Composer member={MEMBER} />)

    expect(screen.getByPlaceholderText("What's on your mind?")).toBeInTheDocument()
    const postButton = screen.getByRole('button', { name: 'Post' })
    expect(postButton).toHaveAttribute('data-slot', 'button')
  })

  it('drops the island card chrome in bare mode for embedding in a dialog', () => {
    const { container } = render(<Composer member={MEMBER} bare />)

    const section = container.querySelector('section')
    expect(section).not.toBeNull()
    expect(section).not.toHaveClass('island-shell')
    expect(section).toHaveClass('relative')
    expect(screen.getByPlaceholderText("What's on your mind?")).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Post' })).toBeInTheDocument()
  })

  it('keeps the Post button disabled until there is text', () => {
    render(<Composer member={MEMBER} />)

    const postButton = screen.getByRole('button', { name: 'Post' })
    expect(postButton).toBeDisabled()

    const textarea = screen.getByPlaceholderText("What's on your mind?")
    fireEvent.input(textarea, { target: { value: 'Hello world' } })

    expect(postButton).not.toBeDisabled()
  })

  it('accepts text input', () => {
    render(<Composer member={MEMBER} />)

    const textarea = screen.getByPlaceholderText("What's on your mind?") as HTMLTextAreaElement
    fireEvent.input(textarea, { target: { value: 'Hello world' } })

    expect(textarea.value).toBe('Hello world')
  })

  it('publishes the trimmed text and clears the editor', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true)
    render(<Composer member={MEMBER} onSubmit={onSubmit} />)

    const textarea = screen.getByPlaceholderText("What's on your mind?") as HTMLTextAreaElement
    fireEvent.input(textarea, { target: { value: '  Hello world  ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Post' }))

    expect(onSubmit).toHaveBeenCalledWith('Hello world', undefined, 'PUBLIC')
    await waitFor(() => expect(textarea.value).toBe(''))
  })

  it('keeps the text when publishing fails', async () => {
    const onSubmit = vi.fn().mockResolvedValue(false)
    render(<Composer member={MEMBER} onSubmit={onSubmit} />)

    const textarea = screen.getByPlaceholderText("What's on your mind?") as HTMLTextAreaElement
    fireEvent.input(textarea, { target: { value: 'Hello world' } })
    fireEvent.click(screen.getByRole('button', { name: 'Post' }))

    expect(onSubmit).toHaveBeenCalledWith('Hello world', undefined, 'PUBLIC')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Post' })).not.toBeDisabled())
    expect(textarea.value).toBe('Hello world')
  })

  it('renders chips as static buttons with icons', () => {
    render(<Composer member={MEMBER} />)

    const photoChip = screen.getByRole('button', { name: 'Photo' })
    expect(photoChip.tagName).toBe('BUTTON')
    // Check for the SVG icon from lucide-react
    expect(photoChip.querySelector('svg')).not.toBeNull()
  })

  it('renders all four media chips', () => {
    render(<Composer member={MEMBER} />)

    for (const chip of ['Photo', 'Video', 'Feeling', 'Poll']) {
      expect(screen.getByRole('button', { name: chip })).toBeInTheDocument()
    }
  })

  it('opens the photo picker when the Photo chip is clicked', () => {
    render(<Composer member={MEMBER} />)
    const input = screen.getByLabelText('Choose photos') as HTMLInputElement
    const click = vi.spyOn(input, 'click')

    fireEvent.click(screen.getByRole('button', { name: 'Photo' }))

    expect(click).toHaveBeenCalledTimes(1)
  })

  it('uploads a photo chosen from the Photo chip and attaches it to the post', async () => {
    uploadMedia.mockReset()
    uploadMedia.mockResolvedValue({ id: 'media-1', kind: 'image', status: 'ready' })
    const onSubmit = vi.fn().mockResolvedValue(true)
    render(<Composer member={MEMBER} onSubmit={onSubmit} />)

    const file = new File(['image bytes'], 'photo.png', { type: 'image/png' })
    fireEvent.change(screen.getByLabelText('Choose photos'), { target: { files: [file] } })

    expect(await screen.findByAltText('photo.png')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Post' })).not.toBeDisabled()

    fireEvent.click(screen.getByRole('button', { name: 'Post' }))

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith('', { mediaIds: ['media-1'], type: 'PHOTO' }, 'PUBLIC'),
    )
    expect(uploadMedia).toHaveBeenCalledWith(file, {
      onProgress: expect.any(Function),
      signal: expect.any(AbortSignal),
    })
  })

  it('keeps the composer open and shows an error when the upload fails', async () => {
    uploadMedia.mockReset()
    uploadMedia.mockRejectedValue(new Error('Media upload failed'))
    const onSubmit = vi.fn().mockResolvedValue(true)
    render(<Composer member={MEMBER} onSubmit={onSubmit} />)

    const textarea = screen.getByPlaceholderText("What's on your mind?") as HTMLTextAreaElement
    fireEvent.input(textarea, { target: { value: 'A photo' } })
    fireEvent.change(screen.getByLabelText('Choose photos'), {
      target: { files: [new File(['bytes'], 'broken.png', { type: 'image/png' })] },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Post' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Media upload failed')
    expect(onSubmit).not.toHaveBeenCalled()
    expect(textarea.value).toBe('A photo')
    expect(screen.getByAltText('broken.png')).toBeInTheDocument()
  })

  it('shows upload progress before post creation, then shows the overlay only for post creation', async () => {
    const uploadGate = deferred<{ id: string; kind: string; status: string }>()
    const postGate = deferred<boolean>()
    uploadMedia.mockReset().mockImplementation((_file, { onProgress }) => {
      onProgress({ loaded: 5, total: 10, percentage: 50 })
      return uploadGate.promise
    })
    const onSubmit = vi.fn(() => postGate.promise)
    const { container } = render(<Composer member={MEMBER} onSubmit={onSubmit} />)
    const file = new File(['0123456789'], 'half.png', { type: 'image/png' })
    fireEvent.change(screen.getByLabelText('Choose photos'), { target: { files: [file] } })
    fireEvent.click(screen.getByRole('button', { name: 'Post' }))

    expect(screen.getByRole('progressbar', { name: 'Uploading half.png' })).toHaveAttribute('aria-valuenow', '50')
    expect(screen.getByPlaceholderText("What's on your mind?")).toBeDisabled()
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
    expect(container.querySelector('[aria-busy="true"]')).toBeNull()

    await act(async () => uploadGate.resolve({ id: 'media-1', kind: 'image', status: 'ready' }))
    expect(onSubmit).toHaveBeenCalledWith('', { mediaIds: ['media-1'], type: 'PHOTO' }, 'PUBLIC')
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull()
    expect(screen.getByRole('status')).toHaveTextContent('Posting…')

    await act(async () => postGate.resolve(true))
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
  })

  it('aggregates progress across sequential files and shows indeterminate progress when a total is unknown', async () => {
    const first = deferred<{ id: string; kind: string; status: string }>()
    const second = deferred<{ id: string; kind: string; status: string }>()
    uploadMedia.mockReset()
      .mockImplementationOnce((_file, { onProgress }) => {
        onProgress({ loaded: 2, total: 4, percentage: 50 })
        return first.promise
      })
      .mockImplementationOnce((_file, { onProgress }) => {
        onProgress({ loaded: 3, total: 6, percentage: 50 })
        return second.promise
      })
    const onSubmit = vi.fn().mockResolvedValue(true)
    render(<Composer member={MEMBER} onSubmit={onSubmit} />)
    fireEvent.change(screen.getByLabelText('Choose photos'), {
      target: { files: [new File(['1234'], 'first.png'), new File(['123456'], 'second.png')] },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Post' }))

    expect(screen.getByRole('progressbar', { name: 'Uploading first.png' })).toHaveAttribute('aria-valuenow', '20')
    await act(async () => first.resolve({ id: 'one', kind: 'image', status: 'ready' }))
    expect(screen.getByRole('progressbar', { name: 'Uploading second.png' })).toHaveAttribute('aria-valuenow', '70')

    act(() => uploadMedia.mock.calls[1][1].onProgress({ loaded: 3, total: 0, percentage: null }))
    const progress = screen.getByRole('progressbar', { name: 'Uploading second.png' })
    expect(progress).not.toHaveAttribute('aria-valuenow')
    expect(screen.queryByText(/%/)).not.toBeInTheDocument()
    await act(async () => second.resolve({ id: 'two', kind: 'image', status: 'ready' }))
    expect(onSubmit).toHaveBeenCalledWith('', { mediaIds: ['one', 'two'], type: 'PHOTO' }, 'PUBLIC')
  })

  it('aborts an active upload when unmounted', () => {
    let uploadSignal: AbortSignal | undefined
    uploadMedia.mockReset().mockImplementation((_file, { signal }) => {
      uploadSignal = signal
      return new Promise((_resolve, reject) => {
        signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')), { once: true })
      })
    })
    const { unmount } = render(<Composer member={MEMBER} onSubmit={vi.fn()} />)
    fireEvent.change(screen.getByLabelText('Choose photos'), {
      target: { files: [new File(['bytes'], 'pending.png')] },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Post' }))

    unmount()

    expect(uploadSignal?.aborted).toBe(true)
  })

  it('shows Posting… while publishing and ignores a second rapid Post click', async () => {
    const gate = deferred<boolean>()
    const onSubmit = vi.fn(() => gate.promise)
    render(<Composer member={MEMBER} onSubmit={onSubmit} />)

    const textarea = screen.getByPlaceholderText("What's on your mind?") as HTMLTextAreaElement
    fireEvent.input(textarea, { target: { value: 'Hello world' } })
    const postButton = screen.getByRole('button', { name: 'Post' })
    fireEvent.click(postButton)
    fireEvent.click(postButton)

    expect(onSubmit).toHaveBeenCalledTimes(1)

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
    expect(inertContent).toContainElement(textarea)
    expect(inertContent).not.toContainElement(status)
    expect(postButton).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Photo' })).toBeDisabled()

    await act(async () => {
      gate.resolve(true)
    })

    expect(screen.getByRole('status')).toBeEmptyDOMElement()
    expect(region).toHaveAttribute('aria-busy', 'false')
  })

  it('defaults to Public and submits the chosen visibility', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true)
    render(<Composer member={MEMBER} onSubmit={onSubmit} />)

    expect(screen.getByRole('button', { name: 'Public' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Private' })).toHaveAttribute('aria-pressed', 'false')

    fireEvent.click(screen.getByRole('button', { name: 'Private' }))
    fireEvent.change(screen.getByPlaceholderText("What's on your mind?"), {
      target: { value: 'Only for me' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Post' }))

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith('Only for me', undefined, 'PRIVATE'),
    )
  })

  it('renders the composer in Japanese', () => {
    localStorage.setItem('language', 'ja')
    render(
      <MockedProvider mocks={[]}>
        <I18nProvider><Composer member={MEMBER} onSubmit={vi.fn().mockResolvedValue(true)} /></I18nProvider>
      </MockedProvider>,
    )

    expect(screen.getByPlaceholderText('今の気持ちを書いてみましょう？')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '投稿' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '写真' })).toBeInTheDocument()
  })
})
