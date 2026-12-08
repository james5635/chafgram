import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MockedProvider } from '@apollo/client/testing/react'
import type { ReactNode } from 'react'

const navigate = vi.hoisted(() => vi.fn())

vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>()
  return {
    ...actual,
    createFileRoute: (_path: string) => (config: unknown) => config,
    useLocation: () => ({ pathname: '/admin' }),
    useParams: () => ({}),
    useNavigate: () => navigate,
    useSearch: () => ({}),
    Link: ({ to, children, ...rest }: Record<string, any>) => (
      <a href={String(to)} {...rest}>{children as ReactNode}</a>
    ),
  }
})

import { Admin } from './admin'
import {
  AdminAuditLogDocument,
  AdminMembersDocument,
  AdminReportsDocument,
  MeDocument,
  ResolveReportDocument,
  SetMemberRoleDocument,
  UpdateWorkspaceDocument,
  WorkspaceDocument,
  AddLoginImageDocument,
  RemoveLoginImageDocument,
  SelectLoginImageDocument,
} from '../generated/graphql'
import { I18nProvider } from '../i18n'

const { uploadMedia } = vi.hoisted(() => ({ uploadMedia: vi.fn() }))
vi.mock('../lib/media-upload-client', () => ({ uploadMedia }))

const ME_ADMIN = {
  __typename: 'Member' as const,
  id: '1', username: 'alice', displayName: 'Alice', bio: null, location: null, link: null,
  skills: [], avatarMediaId: null, avatarUrl: null, coverMediaId: null, coverUrl: null,
  role: 'admin', status: 'active', language: 'en', followerCount: 0, followingCount: 0,
  isFollowing: false, createdAt: '2024-01-01T00:00:00Z',
}

const MEMBER_DETAIL = {
  __typename: 'MemberDetail' as const,
  id: '2', username: 'maya', displayName: 'Maya', email: 'maya@example.com',
  role: 'member', status: 'active', emailVerifiedAt: null, createdAt: '2024-02-01T00:00:00Z',
}

const REPORT = {
  __typename: 'Report' as const,
  id: 'r1', reporterId: '2', targetType: 'post', targetId: 'p1', reason: 'spam',
  status: 'open', resolvedBy: null, resolvedAt: null, createdAt: '2026-12-08T10:00:00Z',
}

const AUDIT = {
  __typename: 'AuditLogEntry' as const,
  id: 'a1', actorId: '1', action: 'member.suspend', targetType: 'user', targetId: '2',
  createdAt: '2026-12-08T10:00:00Z',
}

const WORKSPACE = {
  __typename: 'Workspace' as const,
  name: 'Chafgram',
  slug: 'chafgram',
  primaryColor: null,
  logoMediaId: null,
  storyTtlHours: 24,
  storyAutoAdvanceSeconds: 5,
}

const LOGIN_IMAGE = { __typename: 'LoginImage' as const, id: '1', mediaId: '9' }
const NEW_LOGIN_IMAGE = { __typename: 'LoginImage' as const, id: '2', mediaId: '12' }

const meMock = (me = ME_ADMIN) => ({ request: { query: MeDocument }, result: { data: { me } } })
const membersMock = {
  request: { query: AdminMembersDocument, variables: { first: 50, query: '' } },
  result: { data: { members: [MEMBER_DETAIL] } },
}
const reportsMock = {
  request: { query: AdminReportsDocument, variables: { first: 100 } },
  result: { data: { reportQueue: [REPORT] } },
}
const auditMock = {
  request: { query: AdminAuditLogDocument, variables: { first: 100 } },
  result: { data: { auditLog: [AUDIT] } },
}

function renderAdmin(mocks: unknown[]) {
  return render(
    <MockedProvider mocks={mocks as never}>
      <I18nProvider>
        <Admin />
      </I18nProvider>
    </MockedProvider>,
  )
}

beforeEach(() => {
  navigate.mockClear()
})

describe('Admin dashboard', () => {
  it('shows members, resolves a report and lists the audit log', async () => {
    renderAdmin([
      meMock(), meMock(), membersMock, reportsMock, auditMock,
      {
        request: { query: SetMemberRoleDocument, variables: { id: '2', role: 'ADMIN' } },
        result: { data: { setMemberRole: { __typename: 'MemberDetail', id: '2', role: 'admin', status: 'active' } } },
      },
      {
        request: { query: ResolveReportDocument, variables: { id: 'r1', resolution: 'actioned', note: null } },
        result: { data: { resolveReport: { __typename: 'Report', id: 'r1', status: 'actioned' } } },
      },
    ])

    // The dashboard is the first tab and shows graphical distributions.
    expect(await screen.findByText('Members by status')).toBeInTheDocument()
    expect(screen.getByText('Reports by status')).toBeInTheDocument()
    expect(screen.getByTestId('member-status-active')).toHaveTextContent('1')
    // The section nav sits in a left column on desktop, like Settings.
    expect(document.querySelector('[data-slot="tabs"]')).toHaveAttribute('data-orientation', 'vertical')

    fireEvent.click(screen.getByRole('tab', { name: 'Members' }))
    expect(await screen.findByText('Maya')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Admin' }))
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Admin' })).not.toBeDisabled())

    fireEvent.click(screen.getByRole('tab', { name: 'Reports' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Action' }))

    fireEvent.click(screen.getByRole('tab', { name: 'Audit log' }))
    expect(await screen.findByText('member.suspend')).toBeInTheDocument()
  }, 15000)

  it('saves workspace story durations', async () => {
    renderAdmin([
      meMock(), meMock(), membersMock, reportsMock, auditMock,
      { request: { query: WorkspaceDocument }, result: { data: { workspace: WORKSPACE } } },
      {
        request: {
          query: UpdateWorkspaceDocument,
          variables: { storyTtlHours: 48, storyAutoAdvanceSeconds: 5 },
        },
        result: { data: { updateWorkspace: { ...WORKSPACE, storyTtlHours: 48 } } },
      },
    ])

    fireEvent.click(await screen.findByRole('tab', { name: 'Workspace' }))
    fireEvent.change(await screen.findByLabelText('Story expiry (hours)'), { target: { value: '48' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Workspace settings saved')).toBeInTheDocument()
  })

  it('lists, uploads and removes login images', async () => {
    uploadMedia.mockResolvedValue({ id: 12 })
    renderAdmin([
      meMock(), meMock(), membersMock, reportsMock, auditMock,
      { request: { query: WorkspaceDocument }, result: { data: { workspace: { ...WORKSPACE, loginImages: [LOGIN_IMAGE] } } } },
      { request: { query: AddLoginImageDocument, variables: { mediaId: '12' } }, result: { data: { addLoginImage: { __typename: 'LoginImage', id: '2', mediaId: '12' } } } },
      { request: { query: WorkspaceDocument }, result: { data: { workspace: { ...WORKSPACE, loginImages: [LOGIN_IMAGE, NEW_LOGIN_IMAGE] } } } },
      { request: { query: RemoveLoginImageDocument, variables: { id: '1' } }, result: { data: { removeLoginImage: true } } },
      { request: { query: WorkspaceDocument }, result: { data: { workspace: { ...WORKSPACE, loginImages: [NEW_LOGIN_IMAGE] } } } },
    ])

    fireEvent.click(await screen.findByRole('tab', { name: 'Login images' }))
    expect(await screen.findByText('Login screen images')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Upload image'), {
      target: { files: [new File(['x'], 'photo.png', { type: 'image/png' })] },
    })
    await waitFor(() => expect(uploadMedia).toHaveBeenCalled())
    // Wait for the add refetch before removing, so the two refetches cannot race.
    await screen.findByRole('button', { name: 'Remove login image 12' })

    fireEvent.click(screen.getByRole('button', { name: 'Remove login image 9' }))
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Remove login image 9' })).not.toBeInTheDocument())
  })

  it('shows an error when login images cannot load', async () => {
    renderAdmin([
      meMock(), meMock(), membersMock, reportsMock, auditMock,
      { request: { query: WorkspaceDocument }, error: new Error('boom') },
    ])
    fireEvent.click(await screen.findByRole('tab', { name: 'Login images' }))

    expect(await screen.findByText('Could not load the login images.')).toBeInTheDocument()
  })

  it('surfaces a failed login image removal', async () => {
    renderAdmin([
      meMock(), meMock(), membersMock, reportsMock, auditMock,
      { request: { query: WorkspaceDocument }, result: { data: { workspace: { ...WORKSPACE, loginImages: [LOGIN_IMAGE] } } } },
      { request: { query: RemoveLoginImageDocument, variables: { id: '1' } }, error: new Error('offline') },
    ])
    fireEvent.click(await screen.findByRole('tab', { name: 'Login images' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Remove login image 9' }))

    expect(await screen.findByText('Could not remove the image.')).toBeInTheDocument()
  })

  it('selects a login image and can clear it', async () => {
    renderAdmin([
      meMock(), meMock(), membersMock, reportsMock, auditMock,
      { request: { query: WorkspaceDocument }, result: { data: { workspace: { ...WORKSPACE, loginImages: [LOGIN_IMAGE], loginImage: null } } } },
      { request: { query: SelectLoginImageDocument, variables: { id: '1' } }, result: { data: { selectLoginImage: true } } },
      { request: { query: WorkspaceDocument }, result: { data: { workspace: { ...WORKSPACE, loginImages: [LOGIN_IMAGE], loginImage: LOGIN_IMAGE } } } },
      { request: { query: SelectLoginImageDocument, variables: { id: null } }, result: { data: { selectLoginImage: true } } },
      { request: { query: WorkspaceDocument }, result: { data: { workspace: { ...WORKSPACE, loginImages: [LOGIN_IMAGE], loginImage: null } } } },
    ])

    fireEvent.click(await screen.findByRole('tab', { name: 'Login images' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Use this image 9' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Use the default background' }))
  })

  it('turns non-admins away', async () => {
    renderAdmin([meMock({ ...ME_ADMIN, role: 'member' }), meMock({ ...ME_ADMIN, role: 'member' })])

    expect(await screen.findByText('Admins only')).toBeInTheDocument()
    expect(screen.queryByRole('tab', { name: 'Members' })).not.toBeInTheDocument()
  })
})
