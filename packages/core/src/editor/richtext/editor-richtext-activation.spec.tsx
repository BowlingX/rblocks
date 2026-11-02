import { act } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { PageRenderer } from '#cms'
import { createRichBlockDocument } from '#cms/__tests__/rich-block-document.js'
import { IframeIdProvider } from '#frame'
import { renderWithTheme } from '#ui/__tests__/render-with-theme.jsx'

import { editorRichTextActivation } from './editor-richtext-activation.js'
import { getActiveRichTextEditingStore } from './richtext-store-context.js'

function renderInFrame(frameId: string) {
  const { doc, nodeId, registry } = createRichBlockDocument()
  const { container } = renderWithTheme(
    <IframeIdProvider value={frameId}>
      <PageRenderer
        doc={doc}
        registry={registry}
        richTextActivation={editorRichTextActivation}
      />
    </IframeIdProvider>,
  )
  const startEditing = (iframeId: string) =>
    act(() =>
      getActiveRichTextEditingStore()
        .getState()
        .startEditing({
          iframeId,
          nodeId,
          fieldPath: 'body',
          fragment: doc.getRichTextFragment(nodeId, 'body')!,
        }),
    )
  const editable = () =>
    container
      .querySelector('[contenteditable]')
      ?.getAttribute('contenteditable')
  return { startEditing, editable }
}

afterEach(() => {
  act(() => getActiveRichTextEditingStore().getState().stopEditing())
})

describe('editorRichTextActivation', () => {
  it('keeps canvas fields read-only until the editing store targets them', () => {
    const { editable } = renderInFrame('frame-a')
    expect(editable()).toBe('false')
  })

  it('activates the field the editing store targets in its frame', () => {
    const { startEditing, editable } = renderInFrame('frame-a')
    startEditing('frame-a')
    expect(editable()).toBe('true')
  })

  it('leaves the same field in another frame read-only', () => {
    const { startEditing, editable } = renderInFrame('frame-a')
    startEditing('frame-b')
    expect(editable()).toBe('false')
  })

  it('stops editing on Escape', () => {
    const { startEditing, editable } = renderInFrame('frame-a')
    startEditing('frame-a')
    act(() => {
      document.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
      )
    })
    expect(getActiveRichTextEditingStore().getState().isEditing).toBe(false)
    expect(editable()).toBe('false')
  })
})
