import { en, ja, translate, type Language, type TranslationKey } from './dictionaries'

const CODE_KEYS: Record<string, TranslationKey> = {
  INVALID_CREDENTIALS: 'errors.invalidCredentials',
  VALIDATION_FAILED: 'errors.validation',
  DUPLICATE_MEDIA_IDS: 'errors.duplicateMedia',
  MEDIA_NOT_READY: 'errors.mediaNotReady',
  MEMBER_NOT_FOUND: 'errors.memberNotFound',
  POST_NOT_FOUND: 'errors.postNotFound',
  COMMENT_NOT_FOUND: 'errors.commentNotFound',
  MEDIA_NOT_FOUND: 'errors.mediaNotFound',
  CONVERSATION_NOT_FOUND: 'errors.conversationNotFound',
  NOT_AUTHOR: 'errors.notAuthor',
  ACCOUNT_SUSPENDED: 'errors.accountSuspended',
  ROLE_NOT_ALLOWED: 'errors.roleNotAllowed',
  UPLOAD_FAILED: 'errors.uploadFailed',
  SERVER_UNREACHABLE: 'auth.serverUnreachable',
}

const CLASSIFICATION_KEYS: Record<string, TranslationKey> = {
  FORBIDDEN: 'errors.forbidden',
  UNAUTHORIZED: 'errors.unauthorized',
  UNAUTHENTICATED: 'errors.unauthorized',
  NOT_FOUND: 'errors.notFound',
  BAD_REQUEST: 'errors.validation',
}

type GraphQLErrorLike = { extensions?: { code?: unknown; classification?: unknown } }

function graphqlDetails(error: unknown): GraphQLErrorLike | null {
  if (typeof error !== 'object' || error === null || !('errors' in error)) return null
  const errors = (error as { errors?: unknown }).errors
  if (!Array.isArray(errors) || errors.length === 0) return null
  return errors[0] as GraphQLErrorLike
}

/** Translate an API error by stable code, then classification, then raw text. */
export function translateError(error: unknown, language: Language): string {
  const dictionary: Record<string, string> = language === 'ja' ? ja : en
  const detail = graphqlDetails(error)
  const code = detail?.extensions?.code
  const classification = detail?.extensions?.classification
  const localCode = typeof error === 'object' && error !== null
    ? (error as { code?: string }).code
    : undefined

  const key = (typeof code === 'string' && CODE_KEYS[code])
    || (typeof localCode === 'string' && CODE_KEYS[localCode])
    || (typeof classification === 'string' && CLASSIFICATION_KEYS[classification])
  if (key) return translate(dictionary, key)

  if (typeof error === 'object' && error !== null && 'message' in error
    && typeof (error as { message?: unknown }).message === 'string') {
    return (error as { message: string }).message
  }
  return translate(dictionary, 'errors.generic')
}
