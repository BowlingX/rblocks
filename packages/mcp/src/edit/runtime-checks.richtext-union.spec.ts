import { createPageDocument } from '@rblocks/core/cms'
import { defineComponent, field } from '@rblocks/core/schema'
import { expect, it } from 'vitest'
import * as Y from 'yjs'
import * as z from 'zod'

import { projectSchemaRegistry } from '#registry/project-schema.js'

import type { RuntimeCheckContext } from './check-context.js'

import { runtimeOpProblems } from './runtime-checks.js'

const registry = {
  card: defineComponent({
    type: 'card',
    props: field.object({
      body: field.discriminatedUnion('kind', [
        field.object({ kind: z.literal('rich'), content: field.richtext() }),
        field.object({
          kind: z.literal('plain'),
          content: field.object({ text: field.string() }),
        }),
      ]),
    }),
  }),
}

const ctx = {
  components: projectSchemaRegistry(registry),
  schemaRegistry: registry,
  documentTypes: [],
  documentTypeRegistry: {},
  symbols: new Map(),
  assets: new Map(),
  links: new Map(),
  lookups: new Map(),
} satisfies RuntimeCheckContext

const richDoc = {
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text: 'a' }] }],
}

function problemsFor(
  body: z.input<typeof registry.card.props>['body'],
  patch: Record<string, unknown>,
) {
  const doc = createPageDocument({ ydoc: new Y.Doc(), registry })
  const node = doc.addNode('root', 'card', { body })
  return runtimeOpProblems(doc, [{ op: 'set_props', node, patch }], ctx).map(
    (problem) => problem.message,
  )
}

it('checks rich text only in the union branch the node is in', () => {
  const plain = { kind: 'plain', content: { text: 'a' } } as const
  expect(problemsFor(plain, { 'body.content.text': 'b' })).toEqual([])

  const rich = { kind: 'rich', content: richDoc } as const
  expect(problemsFor(rich, { 'body.content.text': 'b' })).toEqual([
    expect.stringContaining('writes inside the rich-text field'),
  ])
})
