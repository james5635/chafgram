import { beforeEach, describe, expect, it, vi } from 'vitest'

const { callBackend: mockCallBackend } = vi.hoisted(() => ({ callBackend: vi.fn() }))
vi.mock('@/lib/backend-proxy', () => ({ callBackend: mockCallBackend }))

import { Route } from './$id'

function get(id = '7', headers: Record<string, string> = {}) {
  const handlers = (Route as any).options.server.handlers
  const request = new Request(`http://localhost/api/login-images/${id}`, { headers })
  return handlers.GET({ params: { id }, request }) as Promise<Response>
}

describe('login image BFF route', () => {
  beforeEach(() => mockCallBackend.mockReset())

  it('forwards to the public login-image bytes route', async () => {
    mockCallBackend.mockResolvedValue(new Response(new Uint8Array([1, 2, 3]), {
      status: 200,
      headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=300' },
    }))

    const response = await get('7', { range: 'bytes=0-1' })

    expect(mockCallBackend).toHaveBeenCalledWith({
      path: '/api/v1/login-images/7/bytes',
      method: 'GET',
      headers: { range: 'bytes=0-1' },
    })
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe('image/png')
  })

  it('rejects a non-numeric id without calling the backend', async () => {
    const response = await get('abc')

    expect(response.status).toBe(400)
    expect(mockCallBackend).not.toHaveBeenCalled()
  })
})
