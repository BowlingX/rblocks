import type { StaticDocument } from '@rblocks/core/cms/static'

import { createPageDocument } from '@rblocks/core/cms'
import { serializeDocument } from '@rblocks/core/cms/static'
import * as Y from 'yjs'

import type { EditOp } from '#edit/ops.js'
import type { OpProblem } from '#edit/static-checks.js'

import { staticOpProblems } from '#edit/static-checks.js'
import {
  applyBatch,
  type EditContext,
  problemText,
  resolveEditInputs,
} from '#tools/edit-core.js'
import { ToolError } from '#tools/tool-error.js'

import type { ComponentSnapshotArgs } from './target.js'

import { memoizedSnapshot } from './snapshot-memo.js'

function addComponentOp(args: ComponentSnapshotArgs): EditOp {
  return {
    op: 'add_component',
    parent: 'root',
    type: args.type,
    props: args.props,
    seedDefaultSlots: args.seedDefaultSlots,
  }
}

function assertNoProblems(problems: OpProblem[]) {
  if (problems.length > 0) throw new ToolError(problemText(problems))
}

/** Materialises one component in a throwaway document, exactly as add_component would. */
export async function buildComponentSnapshot(
  ctx: EditContext,
  args: ComponentSnapshotArgs,
): Promise<StaticDocument> {
  const ops = [addComponentOp(args)]
  assertNoProblems(staticOpProblems(ops, ctx.components))

  const inputs = await resolveEditInputs(ctx, ops)
  assertNoProblems(inputs.problems)

  const doc = createPageDocument({
    ydoc: new Y.Doc(),
    registry: ctx.schemaRegistry,
    documentTypeRegistry: ctx.documentTypeRegistry,
  })
  assertNoProblems(applyBatch(doc, ctx, ops, inputs.resolutions).problems)
  return serializeDocument(doc)
}

export interface SnapshotDeps extends EditContext {
  /** Token-derived key for the component snapshot memo. */
  snapshotScope: string
}

export function componentSnapshot(
  deps: SnapshotDeps,
  args: ComponentSnapshotArgs,
) {
  return memoizedSnapshot(deps.snapshotScope, args, () =>
    buildComponentSnapshot(deps, args),
  )
}
