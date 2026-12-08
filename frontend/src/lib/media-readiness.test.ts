import { describe, expect, it, vi } from 'vitest'
import { waitForMediaReady } from './media-readiness'

describe('waitForMediaReady', () => {
  it('polls until the asset is ready', async () => {
    const statuses = ['PROCESSING', 'PROCESSING', 'READY']
    const fetchStatus = vi.fn(async () => statuses.shift()!)
    const sleep = vi.fn(async () => {})

    await waitForMediaReady(fetchStatus, '9', { sleep })

    expect(fetchStatus).toHaveBeenCalledTimes(3)
    expect(sleep).toHaveBeenCalledTimes(2)
  })

  it('fails fast when processing failed', async () => {
    const sleep = vi.fn(async () => {})

    await expect(waitForMediaReady(async () => 'FAILED', '9', { sleep })).rejects.toThrow('Media failed')
    expect(sleep).not.toHaveBeenCalled()
  })

  it('times out after the attempt budget', async () => {
    const sleep = vi.fn(async () => {})

    await expect(waitForMediaReady(async () => 'PROCESSING', '9', { maxAttempts: 3, sleep }))
      .rejects.toThrow('timed out')
    expect(sleep).toHaveBeenCalledTimes(2)
  })
})
