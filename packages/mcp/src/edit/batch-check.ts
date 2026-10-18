import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import { createPageDocument, NODE_TYPE_SYMBOL_REF } from '@rblocks/core/cms'
import { failureMessage } from '@rblocks/core/internal/utils/failure-message.js'
import { makeYDoc } from '@rblocks/core/yjs'
import * as Y from 'yjs'

import type { RuntimeCheckContext } from './check-context.js'
import type { EditOp } from './ops.js'
import type { RichTextEditTarget } from './richtext-edit.js'

import { type ApplyContext, applyOp } from './apply.js'
import { problems } from './check-context.js'
import { opRuntimeProblems } from './runtime-checks.js'

function createdTypeOf(op: EditOp) {
  return op.op === 'add_component' ? op.type : NODE_TYPE_SYMBOL_REF
}

/** Applies one op per call; a `ref` an op defines resolves for the ops after it. */
export function opRunner(
  doc: PageDocument<SchemaRegistry>,
  applyCtx: Omit<ApplyContext, 'refs'>,
) {
  const refs = new Map<string, string>()
  return (op: EditOp, index: number) => {
    const id = applyOp(doc, op, index, { ...applyCtx, refs })
    if (!id) return []
    const ref = op.op === 'add_component' ? op.ref : undefined
    if (ref) refs.set(ref, id)
    return [{ index, id, type: createdTypeOf(op), ref }]
  }
}

function addressedNodeIds(op: EditOp) {
  const ids = 'node' in op ? [op.node] : []
  return op.op === 'move' ? [...ids, op.target] : ids
}

/** Checks each op against a copy holding the ops before it; a refused op stays off the copy while later ops are still checked. */
export function checkBatch(
  doc: PageDocument<SchemaRegistry>,
  ops: EditOp[],
  ctx: RuntimeCheckContext,
) {
  using ydoc = makeYDoc()
  Y.applyUpdate(ydoc, Y.encodeStateAsUpdate(doc.ydoc))
  const copy = createPageDocument({
    ydoc,
    registry: doc.registry,
    documentId: doc.documentId,
    documentTypeRegistry: ctx.documentTypeRegistry,
  })
  const targets = new Map<number, RichTextEditTarget>()
  const run = opRunner(copy, { symbols: ctx.symbols, richtext: targets })

  const check = (op: EditOp, index: number) => {
    const removed = addressedNodeIds(op).find(
      (id) => !copy.getNodeType(id) && doc.getNodeType(id),
    )
    if (removed) {
      return problems(
        index,
        op.op,
        `"${removed}" is removed by an earlier op in this batch`,
      )
    }
    return opRuntimeProblems(copy, op, index, ctx, targets)
  }
  const apply = (op: EditOp, index: number) => {
    try {
      run(op, index)
      return []
    } catch (error) {
      return problems(
        index,
        op.op,
        `fails after the earlier ops in this batch: ${failureMessage(error)}`,
      )
    }
  }

  const found = ops.flatMap((op, index) => {
    const refused = check(op, index)
    return refused.length > 0 ? refused : apply(op, index)
  })
  return { problems: found, targets }
}
