'use client'

import * as Y from 'yjs'

import {
  type ComponentRegistry,
  type SchemaRegistry,
  createPageDocument,
} from '#cms'
import { defineComponent, field } from '#schema'

export const textSchema = defineComponent({
  type: 'text',
  displayLabel: 'Text',
  props: field.object({ content: field.string() }),
  defaultValues: () => ({ content: '' }),
})

export const textRegistry = { text: textSchema } satisfies SchemaRegistry

function Text({ content }: { content: string }) {
  return (
    <div
      style={{
        padding: 16,
        background: '#f3f4f6',
        margin: 8,
        borderRadius: 8,
      }}
    >
      {content}
    </div>
  )
}

export const textComponents: ComponentRegistry<typeof textRegistry> = {
  text: { schema: textSchema, component: Text },
}

export function createTextDoc(
  contents = ['First node', 'Second node', 'Third node'],
) {
  const doc = createPageDocument({ ydoc: new Y.Doc(), registry: textRegistry })
  for (const content of contents) doc.addNode('root', 'text', { content })
  return doc
}
