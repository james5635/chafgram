import { describe, it, expect, vi, beforeAll } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import ComposerPost from './ComposerPost'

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

function openComposer() {
  fireEvent.click(screen.getByRole('button', { name: /What's on your mind\?/ }))
  return screen.getByRole('dialog', { name: 'Create post' })
}

describe('ComposerPost', () => {
  it('renders the prompt card without a Post button and keeps the composer closed', () => {
    render(<ComposerPost member={MEMBER} onSubmit={vi.fn()} />)

    expect(screen.getByRole('button', { name: /What's on your mind\?/ })).toHaveAttribute(
      'aria-haspopup',
      'dialog',
    )
    expect(screen.queryByRole('button', { name: 'Post' })).not.toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('opens the composer modal when the card is clicked', () => {
    render(<ComposerPost member={MEMBER} onSubmit={vi.fn()} />)

    const dialog = openComposer()

    expect(dialog).toHaveAttribute('data-slot', 'dialog-content')
    expect(screen.getByRole('dialog', { name: 'Create post' })).toBeInTheDocument()
    expect(screen.getByPlaceholderText("What's on your mind?")).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Post' })).toBeDisabled()
    // The card itself still has no Post button — only the modal does.
    expect(dialog).toContainElement(screen.getByRole('button', { name: 'Post' }))
  })

  it('publishes from the modal and closes it on success', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true)
    render(<ComposerPost member={MEMBER} onSubmit={onSubmit} />)

    openComposer()
    fireEvent.input(screen.getByPlaceholderText("What's on your mind?"), {
      target: { value: 'Hello from the modal' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Post' }))

    expect(onSubmit).toHaveBeenCalledWith('Hello from the modal', undefined, 'PUBLIC')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('keeps the modal open and the text when publishing fails', async () => {
    const onSubmit = vi.fn().mockResolvedValue(false)
    render(<ComposerPost member={MEMBER} onSubmit={onSubmit} />)

    openComposer()
    const textarea = screen.getByPlaceholderText("What's on your mind?") as HTMLTextAreaElement
    fireEvent.input(textarea, { target: { value: 'Draft stays' } })
    fireEvent.click(screen.getByRole('button', { name: 'Post' }))

    expect(onSubmit).toHaveBeenCalledWith('Draft stays', undefined, 'PUBLIC')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Post' })).not.toBeDisabled())
    expect(screen.getByRole('dialog', { name: 'Create post' })).toBeInTheDocument()
    expect(textarea.value).toBe('Draft stays')
  })

  it('closes the modal via the close button without publishing', () => {
    const onSubmit = vi.fn().mockResolvedValue(true)
    render(<ComposerPost member={MEMBER} onSubmit={onSubmit} />)

    openComposer()
    fireEvent.input(screen.getByPlaceholderText("What's on your mind?"), {
      target: { value: 'Never posted' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Close composer' }))

    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('resets the composer content when reopened after a successful post', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true)
    render(<ComposerPost member={MEMBER} onSubmit={onSubmit} />)

    openComposer()
    fireEvent.input(screen.getByPlaceholderText("What's on your mind?"), {
      target: { value: 'First post' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Post' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    openComposer()
    const textarea = screen.getByPlaceholderText("What's on your mind?") as HTMLTextAreaElement
    expect(textarea.value).toBe('')
  })
})
