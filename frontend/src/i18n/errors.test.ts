import { describe, expect, it } from 'vitest'
import { translateError } from './errors'

describe('translateError', () => {
  it('uses the stable code for Japanese GraphQL errors', () => {
    const error = {
      errors: [{ extensions: { code: 'INVALID_CREDENTIALS', classification: 'BAD_REQUEST' } }],
    }
    expect(translateError(error, 'ja')).toBe('アカウントが見つからないか、認証情報が正しくありません。')
  })

  it('falls back to a classification-based message for unknown codes', () => {
    const error = {
      errors: [{ extensions: { code: 'SOMETHING_NEW', classification: 'FORBIDDEN' } }],
    }
    expect(translateError(error, 'ja')).toBe('この操作は許可されていません。')
  })

  it('uses a local code for non-GraphQL errors', () => {
    const error = Object.assign(new Error('Those credentials did not match an account.'), {
      code: 'INVALID_CREDENTIALS',
    })
    expect(translateError(error, 'ja')).toBe('アカウントが見つからないか、認証情報が正しくありません。')
  })

  it('falls back to the raw message when nothing is known', () => {
    expect(translateError(new Error('Unexpected failure'), 'en')).toBe('Unexpected failure')
  })
})
