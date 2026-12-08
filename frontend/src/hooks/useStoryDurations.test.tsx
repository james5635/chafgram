import { describe, expect, it } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { MockedProvider } from '@apollo/client/testing/react'
import type { ReactNode } from 'react'
import { WorkspaceDocument } from '../generated/graphql'
import { useStoryAutoAdvanceMs } from './useStoryDurations'

const WORKSPACE = {
  __typename: 'Workspace' as const,
  name: 'Chafgram',
  slug: 'chafgram',
  primaryColor: null,
  logoMediaId: null,
  storyTtlHours: 24,
  storyAutoAdvanceSeconds: 3,
}

function wrapper(mocks: unknown[]) {
  return ({ children }: { children: ReactNode }) => (
    <MockedProvider mocks={mocks as never}>{children}</MockedProvider>
  )
}

describe('useStoryAutoAdvanceMs', () => {
  it('uses the workspace setting', async () => {
    const { result } = renderHook(() => useStoryAutoAdvanceMs(), {
      wrapper: wrapper([{ request: { query: WorkspaceDocument }, result: { data: { workspace: WORKSPACE } } }]),
    })

    await waitFor(() => expect(result.current).toBe(3000))
  })

  it('falls back for a non-positive setting', async () => {
    const { result } = renderHook(() => useStoryAutoAdvanceMs(), {
      wrapper: wrapper([{
        request: { query: WorkspaceDocument },
        result: { data: { workspace: { ...WORKSPACE, storyAutoAdvanceSeconds: 0 } } },
      }]),
    })

    await waitFor(() => expect(result.current).toBe(5000))
  })
})
