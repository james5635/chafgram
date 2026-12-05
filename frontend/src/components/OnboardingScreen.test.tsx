import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MockedProvider } from '@apollo/client/testing/react'

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  updateProfile: vi.fn(),
  uploadMedia: vi.fn(),
  me: null as null | Record<string, unknown>,
  loading: false,
}))

vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>()
  return {
    ...actual,
    useNavigate: () => mocks.navigate,
    Link: ({ to, children, ...rest }: { to: string; children: ReactNode; [key: string]: unknown }) => (
      <a href={String(to)} {...rest}>{children}</a>
    ),
  }
})

vi.mock('@apollo/client/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@apollo/client/react')>()
  return { ...actual, useMutation: () => [mocks.updateProfile] }
})

vi.mock('../lib/media-upload-client', () => ({ uploadMedia: mocks.uploadMedia }))
vi.mock('../hooks/useSessionGuard', () => ({
  useSessionGuard: () => ({ me: mocks.me, loading: mocks.loading }),
}))

import OnboardingScreen from './OnboardingScreen'
import { I18nProvider } from '../i18n'

const ME = {
  id: '1',
  username: 'lena',
  displayName: 'Lena',
  bio: 'Hello team',
  location: null,
  link: null,
  skills: ['React'],
  avatarMediaId: null,
  avatarUrl: null,
  role: 'MEMBER',
  status: 'ACTIVE',
  language: 'en',
  followerCount: 3,
  followingCount: 2,
  isFollowing: false,
  createdAt: '2024-03-01T00:00:00Z',
}

function renderScreen() {
  return render(
    <MockedProvider mocks={[]}>
      <I18nProvider>
        <OnboardingScreen />
      </I18nProvider>
    </MockedProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.me = { ...ME }
  mocks.loading = false
  mocks.updateProfile.mockResolvedValue({ data: { updateProfile: { ...ME } } })
  mocks.uploadMedia.mockResolvedValue({ id: 99 })
  URL.createObjectURL = vi.fn(() => 'blob:preview')
})

describe('OnboardingScreen', () => {
  it('prefills from me and shows the avatar initial', async () => {
    renderScreen()

    expect(await screen.findByDisplayValue('Lena')).toBeInTheDocument()
    expect(screen.getByDisplayValue('Hello team')).toBeInTheDocument()
    expect(screen.getByText('React')).toBeInTheDocument()
    expect(screen.getByText('L')).toBeInTheDocument()
  })

  it('saves display name, bio and skills and navigates home', async () => {
    renderScreen()
    fireEvent.change(await screen.findByLabelText('Display name'), { target: { value: 'Lena Updated' } })
    fireEvent.change(screen.getByLabelText('Bio'), { target: { value: 'New bio' } })
    fireEvent.change(screen.getByLabelText('Add skill'), { target: { value: 'Java' } })
    fireEvent.keyDown(screen.getByLabelText('Add skill'), { key: 'Enter' })

    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }))

    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith({ to: '/' }))
    expect(mocks.updateProfile).toHaveBeenCalledWith({
      variables: { displayName: 'Lena Updated', bio: 'New bio', skills: ['React', 'Java'] },
    })
  })

  it('uploads a picked avatar on save only and sends its media id', async () => {
    renderScreen()
    const file = new File(['avatar'], 'avatar.png', { type: 'image/png' })
    fireEvent.change(await screen.findByLabelText('Change photo'), { target: { files: [file] } })
    expect(mocks.uploadMedia).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }))

    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith({ to: '/' }))
    expect(mocks.uploadMedia).toHaveBeenCalledWith(file, expect.any(Object))
    expect(mocks.updateProfile.mock.calls[0][0].variables.avatarMediaId).toBe('99')
  })

  it('skip navigates home without saving', async () => {
    renderScreen()

    fireEvent.click(await screen.findByRole('button', { name: 'Skip for now' }))

    expect(mocks.navigate).toHaveBeenCalledWith({ to: '/' })
    expect(mocks.updateProfile).not.toHaveBeenCalled()
    expect(mocks.uploadMedia).not.toHaveBeenCalled()
  })

  it('does not overwrite what the member typed when me re-renders', async () => {
    const { rerender } = renderScreen()
    fireEvent.change(await screen.findByLabelText('Display name'), { target: { value: 'Edited name' } })

    mocks.me = { ...ME, displayName: 'Server Value' }
    rerender(
      <MockedProvider mocks={[]}>
        <I18nProvider>
          <OnboardingScreen />
        </I18nProvider>
      </MockedProvider>,
    )

    expect(screen.getByLabelText('Display name')).toHaveValue('Edited name')
  })
})
