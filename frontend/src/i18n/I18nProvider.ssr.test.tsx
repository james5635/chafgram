// @vitest-environment node
import { ApolloClient, ApolloLink, InMemoryCache } from '@apollo/client'
import { ApolloProvider } from '@apollo/client/react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { I18nProvider } from './I18nProvider'

const client = new ApolloClient({ link: ApolloLink.empty(), cache: new InMemoryCache() })

describe('I18nProvider on the server', () => {
  it('renders without a document', () => {
    expect(typeof document).toBe('undefined')
    expect(() => renderToString(
      <ApolloProvider client={client}>
        <I18nProvider><p>hello</p></I18nProvider>
      </ApolloProvider>,
    )).not.toThrow()
  })
})
