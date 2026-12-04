import { ApolloClient, ApolloLink, InMemoryCache } from '@apollo/client'
import { ApolloProvider } from '@apollo/client/react'
import { act } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { I18nProvider, useI18n } from './I18nProvider'

function Label() {
  const { t } = useI18n()
  return <p>{t('search.heading')}</p>
}

describe('I18nProvider hydration', () => {
  it('unhides the page only after the stored language is rendered', async () => {
    const client = new ApolloClient({ link: ApolloLink.empty(), cache: new InMemoryCache() })
    const tree = (
      <ApolloProvider client={client}>
        <I18nProvider><Label /></I18nProvider>
      </ApolloProvider>
    )

    // The real server has no document, so it renders English into the HTML.
    vi.stubGlobal('document', undefined)
    const html = renderToString(tree)
    vi.unstubAllGlobals()
    expect(html).toContain('Search people')

    document.cookie = 'chafgram_language=ja;path=/'
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    document.documentElement.setAttribute('data-language-pending', '1')

    let textWhenUnhidden: string | null = null
    const observer = new MutationObserver(() => {
      if (!document.documentElement.hasAttribute('data-language-pending') && textWhenUnhidden === null) {
        textWhenUnhidden = container.textContent
      }
    })
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-language-pending'],
    })

    await act(async () => {
      hydrateRoot(container, tree)
      await Promise.resolve()
    })
    await act(async () => { await Promise.resolve() })

    observer.disconnect()
    expect(textWhenUnhidden).toBe('ユーザーを検索')
    container.remove()
  })
})
