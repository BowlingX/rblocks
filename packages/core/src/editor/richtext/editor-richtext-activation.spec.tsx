import type { ReactNode } from 'react'

import { act } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import * as Y from 'yjs'

import { PageRenderer, createPageDocument } from '#cms'
import { IframeIdProvider } from '#frame'
import { defineComponent, field } from '#schema'
import { pm } from '#tiptap/__fixtures__/pm-builder.js'
import { renderWithTheme } from '#ui/__tests__/render-with-theme.jsx'

import { editorRichTextActivation } from './editor-richtext-activation.js'
import { getActiveRichTextEditingStore } from './richtext-store-context.js'

const textSchema = defineComponent({
  type: 'text',
  props: field.object({ content: field.richtext({ label: 'Content' }) }),
})

function Text({ content }: { content: ReactNode }) {
  return <div>{content}</div>
}

const registry = { text: { schema: textSchema, component: Text } }

function renderInFrame(frameId: string) {
  const doc = createPageDocument({
    ydoc: new Y.Doc(),
    registry: { text: textSchema },
  })
  const nodeId = doc.addNode('root', 'text', {
    content: pm.doc(pm.p('Hello')),
  })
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
          fieldPath: 'content',
          fragment: doc.getRichTextFragment(nodeId, 'content')!,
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
})
