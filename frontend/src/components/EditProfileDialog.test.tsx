import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MockedProvider } from '@apollo/client/testing/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { I18nProvider } from '../i18n'
import { Toaster } from './ui/toast'
import EditProfileDialog from './EditProfileDialog'
import { UpdateProfileDocument } from '../generated/graphql'

const uploadMedia = vi.fn()

vi.mock('../lib/media-upload-client', () => ({
  uploadMedia: (...args: unknown[]) => uploadMedia(...args),
}))

beforeEach(() => {
  uploadMedia.mockReset()
  localStorage.clear()
})

const member = {
  displayName: 'Alice Admin',
  bio: 'Building things',
  location: 'Phnom Penh',
  link: 'https://example.com',
  skills: ['React', 'TypeScript'],
  avatarMediaId: '42',
  avatarUrl: 'https://media.example.com/avatar.png',
  createdAt: '2024-03-01T00:00:00.000Z',
}

const mutationMock = (variables: Record<string, unknown>) => ({
  request: { query: UpdateProfileDocument, variables },
  result: { data: { updateProfile: { ...member, ...variables } } },
})

function renderDialog(overrides: Partial<typeof member> = {}, mocks: unknown[] = [], onOpenChange = vi.fn(), onSaved = vi.fn()) {
  const props = { ...member, ...overrides }
  return {
    onOpenChange,
    onSaved,
    ...render(
      <MockedProvider mocks={mocks as never}>
        <I18nProvider>
          <Toaster />
          <EditProfileDialog open onOpenChange={onOpenChange} initial={props} onSaved={onSaved} />
        </I18nProvider>
      </MockedProvider>,
    ),
  }
}

describe('EditProfileDialog', () => {
  it('opens pre-filled with the current member values', () => {
    renderDialog()

    expect(screen.getByRole('dialog', { name: 'Edit Profile' })).toBeInTheDocument()
    expect(screen.getByLabelText('Display name')).toHaveValue('Alice Admin')
    expect(screen.getByLabelText('Bio')).toHaveValue('Building things')
    expect(screen.getByLabelText('Location')).toHaveValue('Phnom Penh')
    expect(screen.getByLabelText('Link')).toHaveValue('https://example.com')
    expect(screen.getByText('React')).toBeInTheDocument()
    expect(screen.getByText('TypeScript')).toBeInTheDocument()
    expect(screen.getByText('2/20')).toBeInTheDocument()
  })

  it('scrolls the form in a plain container, not the fieldset', () => {
    renderDialog()

    // Chrome refuses to scroll a fieldset constrained by flex layout, which
    // left the lower fields unreachable. The scroll container must be a div.
    const scroller = screen.getByLabelText('Display name').closest('.overflow-y-auto')
    expect(scroller).not.toBeNull()
    expect(scroller?.tagName).not.toBe('FIELDSET')
    expect(scroller?.querySelector('fieldset')).not.toBeNull()
  })

  it('saves trimmed values and reports the mutation result', async () => {
    const onSaved = vi.fn()
    renderDialog({ displayName: 'Alice B' }, [mutationMock({
      displayName: 'Alice B', bio: 'Building things', location: 'Phnom Penh',
      link: 'https://example.com', skills: ['React', 'TypeScript'], avatarMediaId: '42',
    })], vi.fn(), onSaved)

    fireEvent.change(screen.getByLabelText('Display name'), { target: { value: '  Alice B  ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    expect(onSaved.mock.calls[0][0].displayName).toBe('Alice B')
  })

  it('uploads a cover and saves its media id', async () => {
    uploadMedia.mockResolvedValue({ id: 77 })
    const onSaved = vi.fn()
    renderDialog({}, [mutationMock({
      displayName: 'Alice Admin', bio: 'Building things', location: 'Phnom Penh',
      link: 'https://example.com', skills: ['React', 'TypeScript'], avatarMediaId: '42',
      coverMediaId: '77',
    })], vi.fn(), onSaved)

    fireEvent.change(screen.getByLabelText('Change cover'), {
      target: { files: [new File(['x'], 'cover.png', { type: 'image/png' })] },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(onSaved).toHaveBeenCalled())
    expect(uploadMedia).toHaveBeenCalledWith(expect.any(File), expect.anything())
  })

  it('adds and removes skills with keyboard and buttons, and enforces the 20-skill cap', { timeout: 20000 }, () => {
    renderDialog({ skills: ['React'] })
    const input = screen.getByLabelText('Add skill')

    fireEvent.change(input, { target: { value: 'GraphQL' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(screen.getByText('GraphQL')).toBeInTheDocument()

    fireEvent.change(input, { target: { value: 'React' } })
    fireEvent.keyDown(input, { key: 'Enter' }) // duplicate, case-insensitive: ignored
    expect(screen.getAllByText('React')).toHaveLength(1)

    for (let i = 0; i < 30; i += 1) {
      fireEvent.change(input, { target: { value: `skill-${i}` } })
      fireEvent.keyDown(input, { key: 'Enter' })
    }
    expect(screen.getByText('20/20')).toBeInTheDocument()
    expect(screen.getByText(/at most 20 skills/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Remove React' }))
    expect(screen.queryByText('React')).not.toBeInTheDocument()
  })

  it('rejects an invalid link and blocks saving', async () => {
    const onSaved = vi.fn()
    const mock = mutationMock({
      displayName: 'Alice Admin', bio: 'Building things', location: 'Phnom Penh',
      link: 'not-a-url', skills: ['React', 'TypeScript'], avatarMediaId: '42',
    })
    renderDialog({ link: 'not-a-url' }, [mock], vi.fn(), onSaved)

    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText(/must start with http/)).toBeInTheDocument()
    expect(onSaved).not.toHaveBeenCalled()
  })

  it('clears the bio when it is emptied before saving', async () => {
    const onSaved = vi.fn()
    renderDialog({ bio: '' }, [mutationMock({
      displayName: 'Alice Admin', bio: '', location: 'Phnom Penh',
      link: 'https://example.com', skills: ['React', 'TypeScript'], avatarMediaId: '42',
    })], vi.fn(), onSaved)

    fireEvent.change(screen.getByLabelText('Bio'), { target: { value: '   ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    expect(onSaved.mock.calls[0][0].bio).toBe('')
  })

  it('cancel discards changes without uploading or saving', () => {
    const onOpenChange = vi.fn()
    const onSaved = vi.fn()
    renderDialog({}, [], onOpenChange, onSaved)

    fireEvent.change(screen.getByLabelText('Display name'), { target: { value: 'Changed' } })
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(onSaved).not.toHaveBeenCalled()
    expect(uploadMedia).not.toHaveBeenCalled()
  })

  it('closes via Escape without saving', async () => {
    const onOpenChange = vi.fn()
    renderDialog({}, [], onOpenChange)

    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })

    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('keeps the edits when the page re-renders with a new initial object', () => {
    const onOpenChange = vi.fn()
    const onSaved = vi.fn()
    const { rerender } = render(
      <MockedProvider mocks={[] as never}>
        <I18nProvider>
          <Toaster />
          <EditProfileDialog open onOpenChange={onOpenChange} initial={member} onSaved={onSaved} />
        </I18nProvider>
      </MockedProvider>,
    )

    fireEvent.change(screen.getByLabelText('Display name'), { target: { value: 'Edited name' } })

    // The page rebuilds `initial` on every render (e.g. when the avatar URL
    // resolves); that must not discard what the member is typing.
    rerender(
      <MockedProvider mocks={[] as never}>
        <I18nProvider>
          <Toaster />
          <EditProfileDialog
            open
            onOpenChange={onOpenChange}
            initial={{ ...member, displayName: 'Server Value' }}
            onSaved={onSaved}
          />
        </I18nProvider>
      </MockedProvider>,
    )

    expect(screen.getByLabelText('Display name')).toHaveValue('Edited name')
  })
})
