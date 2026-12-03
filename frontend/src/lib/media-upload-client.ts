import { applyAuthResponseHeaders, getAccessToken } from './auth-client'
import { uploadLimitFor } from './media-upload-shared'
import type { MediaUploadProgress, MediaUploadResult } from './media-upload-shared'

/** An error with a stable code the UI can translate. */
export class LocalError extends Error {
  constructor(message: string, public readonly code: string) {
    super(message)
  }
}

export interface UploadMediaOptions {
  onProgress: (progress: MediaUploadProgress) => void
  signal?: AbortSignal
}

/** Upload one file to the same-origin BFF while reporting browser transfer bytes. */
export function uploadMedia(file: File, options: UploadMediaOptions): Promise<MediaUploadResult> {
  return new Promise((resolve, reject) => {
    const { onProgress, signal } = options
    if (signal?.aborted) {
      reject(new DOMException('Media upload aborted', 'AbortError'))
      return
    }
    const limit = uploadLimitFor(file.type)
    if (file.size > limit.maxBytes) {
      reject(new Error(limit.message))
      return
    }

    const xhr = new XMLHttpRequest()
    const form = new FormData()
    form.append('file', file)
    let settled = false

    const cleanup = () => signal?.removeEventListener('abort', abort)
    const finish = (callback: () => void) => {
      if (settled) return
      settled = true
      cleanup()
      callback()
    }
    const abort = () => xhr.abort()

    xhr.open('POST', '/api/media/upload')
    const token = getAccessToken()
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`)

    xhr.upload.addEventListener('progress', (event) => {
      const total = event.lengthComputable ? event.total : 0
      onProgress({
        loaded: event.loaded,
        total,
        percentage: event.lengthComputable && total > 0
          ? Math.min(100, Math.round((event.loaded / total) * 100))
          : null,
      })
    })

    xhr.onload = () => {
      applyAuthResponseHeaders({ get: (name) => xhr.getResponseHeader(name) })
      if (xhr.status < 200 || xhr.status >= 300) {
        let message = ''
        try {
          const body = JSON.parse(xhr.responseText) as { error?: unknown; message?: unknown }
          const error = body.error ?? body.message
          if (typeof error === 'string') message = `: ${error}`
        } catch {
          // The status code below still gives the caller useful context.
        }
        finish(() => reject(new LocalError(`Media upload failed (${xhr.status})${message}`, 'UPLOAD_FAILED')))
        return
      }

      try {
        const asset = JSON.parse(xhr.responseText) as {
          id?: string | number
          kind?: string
          status?: string
        }
        if (asset.id === undefined || asset.id === null) throw new Error('Upload response is missing its media id')
        finish(() => resolve({
          id: String(asset.id),
          kind: asset.kind ?? 'image',
          status: asset.status ?? 'ready',
        }))
      } catch (error) {
        finish(() => reject(error instanceof Error ? error : new Error('Invalid media upload response')))
      }
    }
    xhr.onerror = () => finish(() => reject(new LocalError('Media upload network error', 'SERVER_UNREACHABLE')))
    xhr.onabort = () => finish(() => reject(new DOMException('Media upload aborted', 'AbortError')))

    signal?.addEventListener('abort', abort, { once: true })
    xhr.send(form)
  })
}
