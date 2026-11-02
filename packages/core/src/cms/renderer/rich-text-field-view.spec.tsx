import type { ReactNode } from 'react'

import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import * as Y from 'yjs'

import { defineComponent, field } from '#schema'
import { pm } from '#tiptap/__fixtures__/pm-builder.js'

import type { RichTextActivation } from './rich-text-activation.js'

import { createPageDocument } from '../document.js'
import { PageRenderer } from './index.js'

const textSchema = defineComponent({
  type: 'text',
  props: field.object({ content: field.richtext({ label: 'Content' }) }),
})

function Text({ content }: { content: ReactNode }) {
  return <div>{content}</div>
}

const registry = { text: { schema: textSchema, component: Text } }

const alwaysActive: RichTextActivation = {
  Field: ({ children }) => <>{children({ active: true, slashHint: null })}</>,
  Chrome: ({ nodeId, fieldPath }) => (
    <span data-testid="chrome">{`${nodeId}:${fieldPath}`}</span>
  ),
}

function renderText(richTextActivation?: RichTextActivation) {
  const doc = createPageDocument({
    ydoc: new Y.Doc(),
    registry: { text: textSchema },
  })
  const nodeId = doc.addNode('root', 'text', {
    content: pm.doc(pm.p('Hello')),
  })
  const { container } = render(
    <PageRenderer
      doc={doc}
      registry={registry}
      richTextActivation={richTextActivation}
    />,
  )
  return {
    nodeId,
    editable: () => container.querySelector('[contenteditable]'),
  }
}

afterEach(cleanup)

describe('RichTextFieldView', () => {
  it('renders read-only without an activation', () => {
    const { editable } = renderText()
    expect(editable()?.getAttribute('contenteditable')).toBe('false')
    expect(screen.getByText('Hello')).toBeTruthy()
    expect(screen.queryByTestId('chrome')).toBeNull()
  })

  it('edits in place and mounts the chrome while the activation reports the field active', () => {
    const { nodeId, editable } = renderText(alwaysActive)
    expect(editable()?.getAttribute('contenteditable')).toBe('true')
    expect(screen.getByTestId('chrome').textContent).toBe(`${nodeId}:content`)
  })
})
