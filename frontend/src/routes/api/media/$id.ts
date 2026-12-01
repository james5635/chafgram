import { createFileRoute } from '@tanstack/react-router'
import { callBackend } from '@/lib/backend-proxy'

/**
 * BFF proxy for authorized media bytes. The browser loads images/videos from
 * `/api/media/:id?exp=...&uid=...&sig=...` (a short-lived backend-signed URL),
 * so the backend URL and credentials stay server-side and <img>/<video> need
 * no bearer header. Unsigned requests keep working for header-authenticated
 * API clients.
 *
 * The backend body is relayed as a stream — never buffered — so multi-GB
 * videos don't sit in BFF memory. The browser's `Range` header is forwarded
 * and the backend's `206`/`416` (with `Content-Range`) is passed through, so
 * <video> can seek without downloading the whole file first.
 */
export const Route = createFileRoute('/api/media/$id')({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const id = params.id
        if (!/^\d+$/.test(id)) {
          return new Response('Invalid media id', { status: 400 })
        }

        // Only signature parameters are relayed; never forward arbitrary
        // query strings to the backend bytes route.
        const signedQuery = new URL(request.url).searchParams
        const query = ['exp', 'uid', 'sig']
          .filter((key) => signedQuery.has(key))
          .map((key) => `${key}=${encodeURIComponent(signedQuery.get(key) ?? '')}`)
          .join('&')

        const headers: Record<string, string> = {}
        const range = request.headers.get('range')
        if (range) headers['range'] = range

        const backend = await callBackend({
          path: `/api/v1/media/${id}/bytes${query ? `?${query}` : ''}`,
          method: 'GET',
          headers,
        })

        // Relay the backend response as-is (200 full body, 206 partial,
        // 416 unsatisfiable, 4xx denies) — the bytes route's deny responses are
        // already indistinguishable by design, and the body is streamed.
        const responseHeaders = new Headers()
        for (const name of ['content-type', 'content-range', 'content-length', 'accept-ranges']) {
          const value = backend.headers.get(name)
          if (value) responseHeaders.set(name, value)
        }
        if (!responseHeaders.has('cache-control')) {
          responseHeaders.set('cache-control', 'private, max-age=300')
        }
        if (!responseHeaders.has('accept-ranges')) {
          responseHeaders.set('accept-ranges', 'bytes')
        }
        return new Response(backend.body, { status: backend.status, headers: responseHeaders })
      },
    },
  },
})
