import { useQuery } from '@apollo/client/react'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { MeDocument } from '../generated/graphql'
import { useHydrated } from '../hooks/useHydrated'
import { en, ja, translate, type Language, type TranslationKey, type TranslationParams } from './dictionaries'
import { translateError } from './errors'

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

function storedLanguage(): Language {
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
  const [language, setLanguageState] = useState<Language>(storedLanguage)
  const appliedServerLanguage = useRef<string | null>(null)
  const hydrated = useHydrated()
  const { data } = useQuery(MeDocument, { skip: !hydrated })

  useEffect(() => {
    document.documentElement.lang = language
  }, [language])

  useEffect(() => {
    const memberLanguage = data?.me?.language
    if ((memberLanguage === 'en' || memberLanguage === 'ja') && memberLanguage !== appliedServerLanguage.current) {
      appliedServerLanguage.current = memberLanguage
      setLanguageState(memberLanguage)
      window.localStorage.setItem('language:session', memberLanguage)
    }
  }, [data?.me?.language])

  useEffect(() => {
    const onSignedOut = () => {
      window.localStorage.removeItem('language:session')
      setLanguageState(browserLanguage())
    }
    window.addEventListener('signed-out', onSignedOut)
    return () => window.removeEventListener('signed-out', onSignedOut)
  }, [])

  const setLanguage = useCallback((next: Language) => {
    setLanguageState(next)
    window.localStorage.setItem('language', next)
    window.localStorage.setItem('language:session', next)
    document.documentElement.lang = next
  }, [])

  const value = useMemo(() => valueFor(language, setLanguage), [language, setLanguage])
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}
