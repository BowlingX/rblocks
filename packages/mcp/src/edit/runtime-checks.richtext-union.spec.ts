import { createPageDocument } from '@rblocks/core/cms'
import { defineComponent, field } from '@rblocks/core/schema'
import { expect, it } from 'vitest'
import * as Y from 'yjs'
import * as z from 'zod'

import { projectSchemaRegistry } from '#registry/project-schema.js'

import { checkContext } from './__fixtures__/runtime-check-doc.js'
import { prepareRichTextEdits } from './richtext-edit.js'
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
  note: defineComponent({
    type: 'note',
    props: field.object({
      body: field.discriminatedUnion('kind', [
        field.object({ kind: z.literal('rich'), content: field.richtext() }),
        field.object({
          kind: z.literal('bare'),
          content: field.richtext({ features: [] }),
        }),
      ]),
    }),
  }),
  plainNote: defineComponent({
    type: 'plainNote',
    props: field.object({
      title: field.string(),
      body: field.union([
        field.object({ content: field.richtext() }),
        field.object({ url: field.string() }),
      ]),
    }),
  }),
}

const ctx = checkContext({
  components: projectSchemaRegistry(registry),
  schemaRegistry: registry,
})

const richDoc = {
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text: 'a' }] }],
}

function problemsFor(
  body: z.input<typeof registry.card.props>['body'],
  ...patches: Record<string, unknown>[]
) {
  const doc = createPageDocument({ ydoc: new Y.Doc(), registry })
  const node = doc.addNode('root', 'card', { body })
  const ops = patches.map((patch) => ({
    op: 'set_props' as const,
    node,
    patch,
  }))
  return runtimeOpProblems(doc, ops, ctx).map((problem) => problem.message)
}

it('checks rich text only in the union branch the node is in', () => {
  const plain = { kind: 'plain', content: { text: 'a' } } as const
  expect(problemsFor(plain, { 'body.content.text': 'b' })).toEqual([])
  expect(problemsFor(plain, { 'body.content': { text: 'b' } })).toEqual([])

  const rich = { kind: 'rich', content: richDoc } as const
  expect(problemsFor(rich, { 'body.content.text': 'b' })).toContainEqual(
    expect.stringContaining('writes inside the rich-text field'),
  )
})

it('checks a later op against every branch once an earlier op of the batch wrote the node', () => {
  const plain = { kind: 'plain', content: { text: 'a' } } as const
  const misaligned = {
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        attrs: { textAlign: 'bogus' },
        content: [{ type: 'text', text: 'x' }],
      },
    ],
  }
  expect(
    problemsFor(
      plain,
      { body: { kind: 'rich', content: richDoc } },
      { 'body.content': misaligned },
    ).join(' '),
  ).toContain('unknown text alignment')
})

const bold = {
  type: 'paragraph',
  content: [{ type: 'text', text: 'b', marks: [{ type: 'bold' }] }],
}

function editProblems(kind: 'rich' | 'bare', patch?: Record<string, unknown>) {
  const doc = createPageDocument({ ydoc: new Y.Doc(), registry })
  const node = doc.addNode('root', 'note', { body: { kind, content: richDoc } })
  const edit = {
    op: 'edit_richtext' as const,
    node,
    path: 'body.content',
    edits: [{ action: 'replace' as const, index: 0, content: bold }],
  }
  const ops = patch ? [{ op: 'set_props' as const, node, patch }, edit] : [edit]
  return prepareRichTextEdits(doc, ops, ctx).problems
}

it('edits rich text against the field of the branch the node is in', () => {
  expect(editProblems('rich')).toEqual([])
  expect(editProblems('bare')).not.toEqual([])
})

it('edits rich text against every branch once an earlier op of the batch wrote the node', () => {
  expect(editProblems('rich', { 'body.kind': 'bare' })).not.toEqual([])
})

it('edits plain union rich text after an unrelated op of the batch wrote the node', () => {
  const doc = createPageDocument({ ydoc: new Y.Doc(), registry })
  const node = doc.addNode('root', 'plainNote', {
    title: 'a',
    body: { content: richDoc },
  })
  const ops = [
    { op: 'set_props' as const, node, patch: { title: 'b' } },
    {
      op: 'edit_richtext' as const,
      node,
      path: 'body.content',
      edits: [
        { action: 'replace' as const, index: 0, content: richDoc.content[0] },
      ],
    },
  ]
  expect(prepareRichTextEdits(doc, ops, ctx).problems).toEqual([])
})
