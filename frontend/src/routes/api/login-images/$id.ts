import { createFileRoute } from '@tanstack/react-router'
import { callBackend } from '@/lib/backend-proxy'

/**
 * BFF proxy for the public login-screen artwork. The backend route serves
 * only media registered in `login_images`, so no bearer or signed URL is
 * needed; the bytes are relayed as a stream with range support.
 */
export const Route = createFileRoute('/api/login-images/$id')({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const id = params.id
        if (!/^\d+$/.test(id)) {
          return new Response('Invalid media id', { status: 400 })
        }

        const headers: Record<string, string> = {}
        const range = request.headers.get('range')
        if (range) headers.range = range

        const backend = await callBackend({
          path: `/api/v1/login-images/${id}/bytes`,
          method: 'GET',
          headers,
        })

        const responseHeaders = new Headers()
        for (const name of ['content-type', 'content-range', 'content-length', 'accept-ranges', 'cache-control']) {
          const value = backend.headers.get(name)
          if (value) responseHeaders.set(name, value)
        }
        return new Response(backend.body, { status: backend.status, headers: responseHeaders })
      },
    },
  },
})
