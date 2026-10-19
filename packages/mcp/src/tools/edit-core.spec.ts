import { createPageDocument } from '@rblocks/core/cms'
import { expect, it } from 'vitest'
import * as Y from 'yjs'

import { editContext } from './__fixtures__/edit-context.js'
import { applyBatch, EditOpsSchema } from './edit-core.js'

const NO_RESOLUTIONS = {
  symbols: new Map(),
  assets: new Map(),
  links: new Map(),
  items: new Map(),
  lookups: new Map(),
}

it('refuses a batch whose later op fails after an earlier one, leaving the document as it was', () => {
  const { ctx } = editContext()
  const doc = createPageDocument({
    ydoc: new Y.Doc(),
    registry: ctx.schemaRegistry,
  })
  const slider = doc.addNode('root', 'slider', {})
  const [slide] = doc.getChildren(`${slider}:slides`)
  const before = Y.encodeStateVector(doc.ydoc)

  const outcome = applyBatch(
    doc,
    ctx,
    [
      { op: 'delete', node: slider },
      { op: 'set_props', node: slide!, patch: { title: 'gone' } },
    ],
    NO_RESOLUTIONS,
  )

  expect(outcome.problems).toMatchObject([
    { index: 1, message: expect.stringContaining('removed by an earlier op') },
  ])
  expect(Y.encodeStateVector(doc.ydoc)).toEqual(before)
  expect(doc.getNodeType(slider)).toBe('slider')
})

it('refuses a move whose target an earlier op removed', () => {
  const { ctx } = editContext()
  const doc = createPageDocument({
    ydoc: new Y.Doc(),
    registry: ctx.schemaRegistry,
  })
  const hero = doc.addNode('root', 'hero', {})
  const slider = doc.addNode('root', 'slider', {})
  const before = Y.encodeStateVector(doc.ydoc)

  const outcome = applyBatch(
    doc,
    ctx,
    [
      { op: 'delete', node: slider },
      { op: 'move', node: hero, target: slider, position: 'after' },
    ],
    NO_RESOLUTIONS,
  )

  expect(outcome.problems).toMatchObject([
    {
      index: 1,
      message: `"${slider}" is removed by an earlier op in this batch`,
    },
  ])
  expect(Y.encodeStateVector(doc.ydoc)).toEqual(before)
})

it('caps the ops of one batch', () => {
  const ops = (count: number) =>
    Array.from({ length: count }, () => ({ op: 'delete', node: 'n1' }))
  expect(EditOpsSchema.safeParse(ops(200)).success).toBe(true)
  expect(EditOpsSchema.safeParse(ops(201)).success).toBe(false)
})
