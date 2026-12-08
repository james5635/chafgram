import { useQuery } from '@apollo/client/react'
import { WorkspaceDocument } from '../generated/graphql'

const FALLBACK_MS = 5000

/** Workspace story pace in milliseconds; 5s while loading, on error, or if unset. */
export function useStoryAutoAdvanceMs(): number {
  const { data } = useQuery(WorkspaceDocument)
  const seconds = data?.workspace.storyAutoAdvanceSeconds
  return seconds && seconds > 0 ? seconds * 1000 : FALLBACK_MS
}
