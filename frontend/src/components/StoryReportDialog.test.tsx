import { MockedProvider } from '@apollo/client/testing/react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { FileReportDocument } from '../generated/graphql'
import { I18nProvider } from '../i18n'
import StoryReportDialog from './StoryReportDialog'

describe('StoryReportDialog', () => {
  it('files a report for the story', async () => {
    const onOpenChange = vi.fn()
    render(
      <MockedProvider mocks={[{
        request: {
          query: FileReportDocument,
          variables: { targetType: 'STORY', targetId: 's1', reason: 'SPAM', details: null },
        },
        result: { data: { fileReport: { __typename: 'Report', id: 'r1', status: 'open' } } },
      }]}>
        <I18nProvider>
          <StoryReportDialog storyId="s1" open onOpenChange={onOpenChange} />
        </I18nProvider>
      </MockedProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Spam' }))
    fireEvent.click(screen.getByRole('button', { name: 'Submit report' }))

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
  })
})
