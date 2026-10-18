import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import { createPageDocument, NODE_TYPE_SYMBOL_REF } from '@rblocks/core/cms'
import { failureMessage } from '@rblocks/core/internal/utils/failure-message.js'
import { makeYDoc } from '@rblocks/core/yjs'
import * as Y from 'yjs'

import type { RuntimeCheckContext } from './check-context.js'
import type { EditOp, OpProblem } from './ops.js'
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

function opProblems(
  doc: PageDocument<SchemaRegistry>,
  copy: PageDocument<SchemaRegistry>,
  [op, index]: [EditOp, number],
  ctx: RuntimeCheckContext,
  richtext: Map<number, RichTextEditTarget>,
) {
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
  return opRuntimeProblems(copy, op, index, ctx, richtext)
}

/**
 * Checks each op against a copy that already holds the ops before it, so a batch is validated the
 * way it applies. `Y.transact` cannot roll back, so the live document changes only once all pass;
 * a refused op stays off the copy while the ops after it are still checked.
 */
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
  const found: OpProblem[] = []
  for (const [index, op] of ops.entries()) {
    const refused = opProblems(doc, copy, [op, index], ctx, targets)
    if (refused.length > 0) {
      found.push(...refused)
      continue
    }
    try {
      run(op, index)
    } catch (error) {
      found.push(
        ...problems(
          index,
          op.op,
          `fails after the earlier ops in this batch: ${failureMessage(error)}`,
        ),
      )
    }
  }
  return { problems: found, targets }
}
