import { createServerFn } from '@tanstack/react-start'
import { getRequestHeader } from '@tanstack/react-start/server'
import { callBackend } from './backend-proxy'

export interface SignedMediaUrl {
  url: string
  expiresAt: string
}

/**
 * The browser→BFF fetch attaches the in-memory bearer to every server-function
 * call (see `auth-client.ts`). Lifting this into a helper keeps the media
 * re-sign path's auth transport explicit and independently testable.
 */
export function mediaAuthHeaders(authorization: string | null | undefined): Record<string, string> {
  return authorization ? { Authorization: authorization } : {}
}

/**
 * Re-sign one media asset for the current viewer after a signed URL expires.
 * The backend re-checks media access before issuing the URL. Signed-URL and
 * bytes paths are excluded from the BFF's refresh-and-retry: a 401 here fails
 * the re-sign instead of consuming or rotating the refresh cookie, and the
 * browser only learns the short-lived URL.
 */
export const refreshMediaUrl = createServerFn({ method: 'GET' })
  .validator((input: { mediaId: string }) => input)
  .handler(async ({ data }): Promise<SignedMediaUrl> => {
    if (!/^\d+$/.test(data.mediaId)) {
      throw new Error('Invalid media id')
    }

    // The browser's access token is in memory; the global BFF fetch attaches
    // it to this server-function call, so /signed-url can authenticate the
    // viewer even after the signed media URL has expired.
    const authorization = getRequestHeader('Authorization')
    const response = await callBackend({
      path: `/api/v1/media/${data.mediaId}/signed-url`,
      method: 'GET',
      headers: mediaAuthHeaders(authorization),
    })
    if (!response.ok) {
      throw new Error(`Media URL refresh failed: ${response.status}`)
    }
    return (await response.json()) as SignedMediaUrl
  })
