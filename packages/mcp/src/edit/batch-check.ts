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
import { staleRevisionProblem } from './node-revision.js'
import { nodeFields, withRefs } from './refs.js'
import { opRuntimeProblems } from './runtime-checks.js'

/**
 * Applies one op per call; a `ref` an op defines resolves for the ops after it. `resolve`
 * swaps the `@<ref>` node fields of an op for the ids created so far.
 */
export function opRunner(
  doc: PageDocument<SchemaRegistry>,
  applyCtx: ApplyContext,
) {
  const refs = new Map<string, string>()
  const resolve = (op: EditOp) => withRefs(op, refs)
  const run = (op: EditOp, index: number) => {
    const id = applyOp(doc, resolve(op), index, applyCtx)
    if (!id) return []
    const ref = 'ref' in op ? op.ref : undefined
    if (ref) refs.set(ref, id)
    return [
      { index, id, type: doc.getNodeType(id) ?? NODE_TYPE_SYMBOL_REF, ref },
    ]
  }
  return { resolve, run }
}

/** Checks each op against a copy holding the ops before it; a refused op stays off the copy while later ops are still checked. */
export function checkBatch(
  doc: PageDocument<SchemaRegistry>,
  ops: EditOp[],
  ctx: RuntimeCheckContext,
) {
  using ydoc = makeYDoc()
  Y.applyUpdate(ydoc, Y.encodeStateAsUpdate(doc.ydoc))
  using copy = createPageDocument({
    ydoc,
    registry: doc.registry,
    documentId: doc.documentId,
    documentTypeRegistry: ctx.documentTypeRegistry,
  })
  const targets = new Map<number, RichTextEditTarget>()
  const runner = opRunner(copy, { symbols: ctx.symbols, richtext: targets })

  const check = (op: EditOp, index: number) => {
    const removed = nodeFields(op)
      .map(({ value }) => value)
      .find((id) => !copy.getNodeType(id) && doc.getNodeType(id))
    if (removed) {
      return problems(
        index,
        op.op,
        `"${removed}" is removed by an earlier op in this batch`,
      )
    }
    const stale = staleRevisionProblem(doc, op)
    if (stale) return problems(index, op.op, stale)
    return opRuntimeProblems(copy, op, index, ctx, targets)
  }
  const apply = (op: EditOp, index: number) => {
    try {
      runner.run(op, index)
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
    const refused = check(runner.resolve(op), index)
    return refused.length > 0 ? refused : apply(op, index)
  })
  return { problems: found, targets }
}
