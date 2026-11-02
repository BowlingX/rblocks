import type { TiptapEditorHTMLElement } from '@tiptap/core'

import * as Y from 'yjs'

import { pm } from '#tiptap/__fixtures__/pm-builder.js'

import { createPageDocument } from '../document.js'
import {
  RichBlockComponent,
  richTextSchema,
} from './static-render-fixtures.jsx'

const schemaRegistry = { richblock: richTextSchema }

/** Renders `richblock` nodes, whose `body` is a rich-text field. */
export const richBlockRegistry = {
  richblock: { schema: richTextSchema, component: RichBlockComponent },
}

/** A page holding one rich-text block reading `text`. */
export function createRichBlockDocument(text = 'Hello') {
  const doc = createPageDocument({
    ydoc: new Y.Doc(),
    registry: schemaRegistry,
  })
  const nodeId = doc.addNode('root', 'richblock', {
    body: pm.doc(pm.p(text)),
  })
  return { doc, nodeId, registry: richBlockRegistry }
}

/** The tiptap editor mounted in `container`. */
export function mountedEditor(container: HTMLElement) {
  const dom = container.querySelector<TiptapEditorHTMLElement>('.ProseMirror')
  if (!dom?.editor) throw new Error('no editor mounted')
  return dom.editor
}
