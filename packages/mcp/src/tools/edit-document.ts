import { createPageDocument } from '@rblocks/core/cms'
import * as z from 'zod'

import type { BackendCredential } from '#auth/backend-token.js'

import { agentIdentity } from '#collab/identity.js'
import { withDocumentRoom } from '#collab/pool.js'
import { staticOpProblems } from '#edit/static-checks.js'

import type { ToolServer } from './guard.js'
import type { RowTarget } from './resolve-row.js'

import {
  applyBatch,
  applyHeld,
  type EditContext,
  editDescription,
  EditOpsSchema,
  EditOutcomeShape,
  type EditResolutions,
  outcomeFields,
  problemReport,
  resolveEditInputs,
} from './edit-core.js'
import { jsonResult } from './result.js'
import { resolveVariantTarget, variantTargetShape } from './variants/resolve.js'

const DESCRIPTION = editDescription(
  'one document',
  'get_document',
  'get_document_nodes',
)

const InputSchema = z.strictObject({
  ...variantTargetShape('edit'),
  ops: EditOpsSchema,
})

type EditInput = z.infer<typeof InputSchema>

const OutputSchema = z.object({
  rowId: z.string(),
  variantId: z.string(),
  ...EditOutcomeShape,
})

export interface EditDocumentDeps extends EditContext {
  collabUrl: string
  credential: () => Promise<BackendCredential>
}

export async function editInRoom(
  deps: EditDocumentDeps,
  target: RowTarget,
  ops: EditInput['ops'],
  resolutions: EditResolutions,
) {
  return await withDocumentRoom(
    {
      collabUrl: deps.collabUrl,
      credential: await deps.credential(),
      variantId: target.variantId,
      user: () => agentIdentity(deps.gql),
      requireWritable: true,
    },
    (ydoc, editing) => {
      using doc = createPageDocument({
        ydoc,
        registry: deps.schemaRegistry,
        // The DOCUMENT id, not the room's variant id; they diverge once a document has several variants.
        documentId: target.documentId,
        documentTypeRegistry: deps.documentTypeRegistry,
      })
      return applyHeld(editing, ops, () =>
        applyBatch(doc, deps, ops, resolutions),
      )
    },
  )
}

async function runEdit(deps: EditDocumentDeps, input: EditInput) {
  const staticProblems = staticOpProblems(input.ops, deps.components)
  if (staticProblems.length > 0) return problemReport(staticProblems)

  // Both land before the room opens: an unreadable symbol reference would otherwise fabricate an empty subdoc.
  const [inputs, target] = await Promise.all([
    resolveEditInputs(deps, input.ops),
    resolveVariantTarget(deps.gql, input),
  ])
  if (inputs.problems.length > 0) return problemReport(inputs.problems)

  const outcome = await editInRoom(deps, target, input.ops, inputs.resolutions)
  if (outcome.problems.length > 0) return problemReport(outcome.problems)

  return jsonResult({
    rowId: input.rowId,
    variantId: target.variantId,
    ...outcomeFields(input.ops, outcome),
  })
}

export function registerEditDocumentTool(
  server: ToolServer,
  deps: EditDocumentDeps,
) {
  server.registerTool(
    'edit_document',
    {
      title: 'Edit document',
      description: DESCRIPTION,
      inputSchema: InputSchema,
      outputSchema: OutputSchema,
      annotations: { readOnlyHint: false, openWorldHint: false },
    },
    (input) => runEdit(deps, input),
  )
}
