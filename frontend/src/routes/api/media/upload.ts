import { createFileRoute } from '@tanstack/react-router'
import { callBackend } from '@/lib/backend-proxy'
import { uploadLimitFor } from '@/lib/media-upload-shared'

export const Route = createFileRoute('/api/media/upload')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let form: FormData
        try {
          form = await request.formData()
        } catch {
          return Response.json({ error: 'A multipart upload is required' }, { status: 400 })
        }

        const file = form.get('file')
        // Use the FormData contract instead of `instanceof File`: multipart
        // parsers can produce File objects from a different runtime realm.
        if (
          typeof file === 'string'
          || !file
          || typeof file.arrayBuffer !== 'function'
          || typeof file.name !== 'string'
          || typeof file.size !== 'number'
        ) {
          return Response.json({ error: 'A file is required' }, { status: 400 })
        }
        const limit = uploadLimitFor(file.type || '')
        if (file.size > limit.maxBytes) {
          return Response.json({ error: limit.message }, { status: 413 })
        }

        const bytes = new Uint8Array(await file.arrayBuffer())
        const backend = await callBackend({
          path: '/api/v1/media',
          method: 'POST',
          multipart: {
            filename: file.name,
            contentType: file.type || 'application/octet-stream',
            bytes,
          },
        })

        const body = await backend.text()
        return new Response(body, {
          status: backend.status,
          headers: { 'content-type': 'application/json' },
        })
      },
    },
  },
})
