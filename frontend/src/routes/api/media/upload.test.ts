import { beforeEach, describe, expect, it, vi } from 'vitest'

const { callBackend: mockCallBackend } = vi.hoisted(() => ({ callBackend: vi.fn() }))
vi.mock('@/lib/backend-proxy', () => ({ callBackend: mockCallBackend }))

import { Route } from './upload'

function post(body?: FormData) {
  const handlers = (Route as any).options.server.handlers
  const form = body ?? new FormData()
  return handlers.POST({ request: { formData: async () => form } }) as Promise<Response>
}

describe('media upload BFF route', () => {
  beforeEach(() => mockCallBackend.mockReset())

  it('forwards a multipart file and returns the backend JSON result', async () => {
    const form = new FormData()
    form.append('file', new File(['photo-bytes'], 'photo.png', { type: 'image/png' }))
    mockCallBackend.mockResolvedValue(
      Response.json({ id: 41, kind: 'IMAGE', status: 'ready', storageKey: '41', sizeBytes: 11 }),
    )

    const response = await post(form)

    expect(mockCallBackend).toHaveBeenCalledTimes(1)
    const call = mockCallBackend.mock.calls[0][0]
    expect(call.path).toBe('/api/v1/media')
    expect(call.method).toBe('POST')
    expect(call.multipart.filename).toBe('photo.png')
    expect(call.multipart.contentType).toBe('image/png')
    expect(Array.from(call.multipart.bytes)).toEqual(Array.from(new TextEncoder().encode('photo-bytes')))
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toContain('application/json')
    expect(await response.json()).toEqual({
      id: 41,
      kind: 'IMAGE',
      status: 'ready',
      storageKey: '41',
      sizeBytes: 11,
    })
  })

  it('rejects a missing file without calling the backend', async () => {
    const response = await post(new FormData())

    expect(response.status).toBe(400)
    expect(mockCallBackend).not.toHaveBeenCalled()
  })

  it('rejects videos over 25 MiB before calling the backend', async () => {
    const form = new FormData()
    form.append('file', new File([new Uint8Array(25 * 1024 * 1024 + 1)], 'large.mp4', { type: 'video/mp4' }))

    const response = await post(form)

    expect(response.status).toBe(413)
    expect(await response.json()).toEqual({ error: 'File exceeds the 25 MiB upload limit' })
    expect(mockCallBackend).not.toHaveBeenCalled()
  })

  it('rejects images over 20 MB with the backend-aligned message before calling the backend', async () => {
    const form = new FormData()
    form.append('file', new File([new Uint8Array(20 * 1024 * 1024 + 1)], 'big.png', { type: 'image/png' }))

    const response = await post(form)

    expect(response.status).toBe(413)
    expect(await response.json()).toEqual({ error: 'Images are limited to 20 MB' })
    expect(mockCallBackend).not.toHaveBeenCalled()
  })

  it('preserves backend error status and JSON body', async () => {
    const form = new FormData()
    form.append('file', new File(['bad'], 'photo.png', { type: 'image/png' }))
    mockCallBackend.mockResolvedValue(Response.json({ message: 'Unsupported media' }, { status: 415 }))

    const response = await post(form)

    expect(response.status).toBe(415)
    expect(response.headers.get('content-type')).toContain('application/json')
    expect(await response.json()).toEqual({ message: 'Unsupported media' })
  })
})
