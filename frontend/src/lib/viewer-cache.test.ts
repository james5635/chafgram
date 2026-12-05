import { beforeEach, describe, expect, it } from 'vitest'
import { clearViewer, readViewer, saveViewer } from './viewer-cache'

beforeEach(() => {
  window.localStorage.clear()
})

describe('viewer cache', () => {
  it('round-trips the signed-in identity', () => {
    saveViewer({ username: 'noface', displayName: 'No Face' })

    expect(readViewer()).toEqual({ username: 'noface', displayName: 'No Face' })
  })

  it('returns null when nothing is cached or the payload is corrupt', () => {
    expect(readViewer()).toBeNull()

    window.localStorage.setItem('chafgram.viewer', 'not json')
    expect(readViewer()).toBeNull()

    window.localStorage.setItem('chafgram.viewer', '{"username":1,"displayName":"No Face"}')
    expect(readViewer()).toBeNull()
  })

  it('clears the cached identity', () => {
    saveViewer({ username: 'noface', displayName: 'No Face' })
    clearViewer()

    expect(readViewer()).toBeNull()
  })
})
