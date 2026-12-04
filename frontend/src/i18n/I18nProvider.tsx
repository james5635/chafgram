import { useQuery } from '@apollo/client/react'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { MeDocument } from '../generated/graphql'
import { useHydrated } from '../hooks/useHydrated'
import { en, ja, translate, type Language, type TranslationKey, type TranslationParams } from './dictionaries'
import { translateError } from './errors'
import { LANGUAGE_COOKIE, parseLanguageCookie } from './language-cookie'

interface I18nValue {
  language: Language
  setLanguage: (language: Language) => void
  t: (key: TranslationKey, params?: TranslationParams) => string
  te: (error: unknown) => string
}

function browserLanguage(): Language {
  if (typeof window === 'undefined') return 'en'
  return window.localStorage.getItem('language') === 'ja' ? 'ja' : 'en'
}

function cookieLanguage(): Language | null {
  // The provider renders on the server too (TanStack Start SSR) — there is no
  // document there, so no cookie can be read until hydration on the client.
  if (typeof document === 'undefined') return null
  return parseLanguageCookie(document.cookie)
}

function writeLanguageCookie(next: Language): void {
  if (typeof window === 'undefined') return
  document.cookie = `${LANGUAGE_COOKIE}=${next};path=/;max-age=31536000;samesite=lax`
}

function storedLanguage(): Language {
  const cookie = cookieLanguage()
  if (cookie) return cookie
  if (typeof window === 'undefined') return 'en'
  const session = window.localStorage.getItem('language:session')
  return session === 'ja' ? 'ja' : session === 'en' ? 'en' : browserLanguage()
}

function valueFor(language: Language, setLanguage: (next: Language) => void): I18nValue {
  const dictionary = language === 'ja' ? ja : en
  return {
    language,
    setLanguage,
    t: (key, params) => translate(dictionary, key, params),
    te: (error) => translateError(error, language),
  }
}

const I18nContext = createContext<I18nValue | null>(null)

/** Providers are mounted at the root; a default keeps isolated component tests working. */
export function useI18n(): I18nValue {
  return useContext(I18nContext) ?? valueFor('en', () => undefined)
}

export function I18nProvider({ children }: { children: ReactNode }) {
  // SSR and the first client render both use English, matching the server HTML.
  // The stored language is applied only after hydration, and the pre-paint
  // marker is removed one render later — once the text is actually translated.
  const [language, setLanguageState] = useState<Language>('en')
  const [languageApplied, setLanguageApplied] = useState(false)
  const appliedServerLanguage = useRef<string | null>(null)
  const userChosen = useRef(false)
  const hydrated = useHydrated()
  const { data } = useQuery(MeDocument, { skip: !hydrated })

  useEffect(() => {
    if (!hydrated || languageApplied) return
    setLanguageState(storedLanguage())
    setLanguageApplied(true)
  }, [hydrated, languageApplied])

  useEffect(() => {
    if (!languageApplied) return
    document.documentElement.lang = language
    document.documentElement.removeAttribute('data-language-pending')
  }, [language, languageApplied])

  useEffect(() => {
    const memberLanguage = data?.me?.language
    if (!userChosen.current && (memberLanguage === 'en' || memberLanguage === 'ja') && memberLanguage !== appliedServerLanguage.current) {
      appliedServerLanguage.current = memberLanguage
      setLanguageState(memberLanguage)
      window.localStorage.setItem('language:session', memberLanguage)
      writeLanguageCookie(memberLanguage)
    }
  }, [data?.me?.language])

  useEffect(() => {
    const onSignedOut = () => {
      window.localStorage.removeItem('language:session')
      userChosen.current = false
      appliedServerLanguage.current = null
      const browser = browserLanguage()
      writeLanguageCookie(browser)
      setLanguageState(browser)
    }
    window.addEventListener('signed-out', onSignedOut)
    return () => window.removeEventListener('signed-out', onSignedOut)
  }, [])

  const setLanguage = useCallback((next: Language) => {
    userChosen.current = true
    setLanguageState(next)
    window.localStorage.setItem('language', next)
    window.localStorage.setItem('language:session', next)
    writeLanguageCookie(next)
    document.documentElement.lang = next
  }, [])

  const value = useMemo(() => valueFor(language, setLanguage), [language, setLanguage])
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}
