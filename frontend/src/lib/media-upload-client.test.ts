import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ACCESS_TOKEN_HEADER,
  RELOGIN_HEADER,
  clearAccessToken,
  consumeReLogin,
  getAccessToken,
  setAccessToken,
} from './auth-client'
import { uploadMedia } from './media-upload-client'
import { MAX_IMAGE_BYTES, MAX_UPLOAD_BYTES } from './media-upload-shared'

class FakeXhr {
  static instances: FakeXhr[] = []
  upload = new EventTarget()
  status = 0
  responseText = ''
  method = ''
  url = ''
  sentBody: Document | XMLHttpRequestBodyInit | null = null
  headers = new Map<string, string>()
  responseHeaders = new Map<string, string>()
  onload: ((event: ProgressEvent) => void) | null = null
  onerror: ((event: ProgressEvent) => void) | null = null
  onabort: ((event: ProgressEvent) => void) | null = null
  open = vi.fn((method: string, url: string) => { this.method = method; this.url = url })
  setRequestHeader = vi.fn((name: string, value: string) => this.headers.set(name.toLowerCase(), value))
  send = vi.fn((body: Document | XMLHttpRequestBodyInit | null) => { this.sentBody = body })
  abort = vi.fn(() => this.onloadAbort())

  constructor() { FakeXhr.instances.push(this) }
  getResponseHeader(name: string) { return this.responseHeaders.get(name.toLowerCase()) ?? null }
  finish(status: number, body: unknown) {
    this.status = status
    this.responseText = typeof body === 'string' ? body : JSON.stringify(body)
    this.onload?.({} as ProgressEvent)
  }
  failNetwork() { this.onerror?.({} as ProgressEvent) }
  onloadAbort() { this.onabort?.({} as ProgressEvent) }
  progress(loaded: number, total: number, lengthComputable = true) {
    const event = new Event('progress') as ProgressEvent
    Object.defineProperties(event, {
      loaded: { value: loaded },
      total: { value: total },
      lengthComputable: { value: lengthComputable },
    })
    this.upload.dispatchEvent(event)
  }
}

beforeEach(() => {
  FakeXhr.instances = []
  clearAccessToken()
  consumeReLogin()
  vi.stubGlobal('XMLHttpRequest', FakeXhr)
})

describe('browser media upload client', () => {
  it('sends the file as multipart with the in-memory bearer', async () => {
    setAccessToken('jwt-browser')
    const file = new File(['photo'], 'photo.png', { type: 'image/png' })
    const pending = uploadMedia(file, { onProgress: vi.fn() })
    const xhr = FakeXhr.instances[0]

    expect(xhr.open).toHaveBeenCalledWith('POST', '/api/media/upload')
    expect(xhr.headers.get('authorization')).toBe('Bearer jwt-browser')
    expect(xhr.sentBody).toBeInstanceOf(FormData)
    expect((xhr.sentBody as FormData).get('file')).toMatchObject({ name: 'photo.png', type: 'image/png' })

    xhr.finish(200, { id: 41, kind: 'IMAGE', status: 'ready', storageKey: '41', sizeBytes: 5 })
    await expect(pending).resolves.toEqual({
      id: '41',
      kind: 'IMAGE',
      status: 'ready',
    })
  })

  it('rejects oversized videos before transferring any bytes', async () => {
    const onProgress = vi.fn()
    const large = new File([new Uint8Array(MAX_UPLOAD_BYTES + 1)], 'large.mp4', { type: 'video/mp4' })
    const pending = uploadMedia(large, { onProgress })

    await expect(pending).rejects.toThrow(/25 MiB/)
    expect(FakeXhr.instances).toHaveLength(0)
    expect(onProgress).not.toHaveBeenCalled()
  })

  it('rejects images over the 20 MB image limit before transferring any bytes', async () => {
    const large = new File([new Uint8Array(MAX_IMAGE_BYTES + 1)], 'big.png', { type: 'image/png' })
    const pending = uploadMedia(large, { onProgress: vi.fn() })

    await expect(pending).rejects.toThrow(/20 MB/)
    expect(FakeXhr.instances).toHaveLength(0)
  })

  it('reports real determinate progress and indeterminate progress without a guessed percentage', async () => {
    const onProgress = vi.fn()
    const pending = uploadMedia(new File(['hello'], 'a.txt'), { onProgress })
    const xhr = FakeXhr.instances[0]

    xhr.progress(2, 5)
    xhr.progress(3, 0, false)

    expect(onProgress).toHaveBeenNthCalledWith(1, { loaded: 2, total: 5, percentage: 40 })
    expect(onProgress).toHaveBeenNthCalledWith(2, { loaded: 3, total: 0, percentage: null })
    xhr.finish(200, { id: 2 })
    await pending
  })

  it('rejects HTTP and network failures with useful errors', async () => {
    const httpPending = uploadMedia(new File(['x'], 'a.txt'), { onProgress: vi.fn() })
    FakeXhr.instances[0].finish(413, { error: 'Too large' })
    await expect(httpPending).rejects.toThrow('413')

    const networkPending = uploadMedia(new File(['x'], 'a.txt'), { onProgress: vi.fn() })
    FakeXhr.instances[1].failNetwork()
    await expect(networkPending).rejects.toThrow(/network/i)
  })

  it('aborts the XHR when its signal is aborted', async () => {
    const controller = new AbortController()
    const pending = uploadMedia(new File(['x'], 'a.txt'), { onProgress: vi.fn(), signal: controller.signal })
    const xhr = FakeXhr.instances[0]

    controller.abort()

    expect(xhr.abort).toHaveBeenCalledOnce()
    await expect(pending).rejects.toThrow(/abort/i)
  })

  it('applies rotated-token and re-login response headers', async () => {
    setAccessToken('stale')
    const rotated = uploadMedia(new File(['x'], 'a.txt'), { onProgress: vi.fn() })
    FakeXhr.instances[0].responseHeaders.set(ACCESS_TOKEN_HEADER, 'rotated')
    FakeXhr.instances[0].finish(200, { id: 3 })
    await rotated
    expect(getAccessToken()).toBe('rotated')

    setAccessToken('stale-again')
    const signedOut = uploadMedia(new File(['x'], 'a.txt'), { onProgress: vi.fn() })
    FakeXhr.instances[1].responseHeaders.set(RELOGIN_HEADER, '1')
    FakeXhr.instances[1].finish(401, { error: 'Unauthorized' })
    await expect(signedOut).rejects.toThrow('401')
    expect(getAccessToken()).toBeNull()
    expect(consumeReLogin()).toBe(true)
  })
})
