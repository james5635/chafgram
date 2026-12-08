import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MockedProvider } from '@apollo/client/testing/react'
import { I18nProvider } from '../i18n'
import { serializeOverlay } from '../lib/story-overlays'
import { useStoryEditor } from '../hooks/useStoryEditor'
import StoryEditor from './StoryEditor'

function renderEditor() {
  function Harness() {
    const editor = useStoryEditor()
    return (
      <I18nProvider>
        <StoryEditor mediaUrl="blob:preview" mediaKind="image" editor={editor} />
        <output data-testid="json">{serializeOverlay(editor.overlay)}</output>
      </I18nProvider>
    )
  }
  return render(<MockedProvider mocks={[]}><Harness /></MockedProvider>)
}

describe('StoryEditor', () => {
  it('adds text and edits it', () => {
    renderEditor()
    fireEvent.click(screen.getByRole('button', { name: 'Text' }))
    fireEvent.click(screen.getByRole('button', { name: 'Add text' }))

    fireEvent.change(screen.getByLabelText('Story text'), { target: { value: 'Hello' } })

    expect(screen.getByTestId('json')).toHaveTextContent('Hello')
  })

  it('removes a selected sticker', () => {
    renderEditor()
    fireEvent.click(screen.getByRole('button', { name: 'Sticker' }))
    fireEvent.click(screen.getByRole('button', { name: 'Location' }))
    fireEvent.change(screen.getByLabelText('Location name'), { target: { value: 'Berlin' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add sticker' }))

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))

    expect(JSON.parse(screen.getByTestId('json').textContent!).stickers).toHaveLength(0)
  })

  it('draws and undoes a stroke', () => {
    renderEditor()
    fireEvent.click(screen.getByRole('button', { name: 'Draw' }))
    const surface = screen.getByTestId('editor-surface')

    fireEvent.pointerDown(surface, { clientX: 10, clientY: 10 })
    fireEvent.pointerMove(surface, { clientX: 20, clientY: 20 })
    fireEvent.pointerUp(surface, { clientX: 20, clientY: 20 })

    expect(JSON.parse(screen.getByTestId('json').textContent!).strokes).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(JSON.parse(screen.getByTestId('json').textContent!).strokes).toHaveLength(0)
  })
})
