import { createPageDocument } from '@rblocks/core/cms'
import * as z from 'zod'

import type { BackendCredential } from '#auth/backend-token.js'

import { agentIdentity } from '#collab/identity.js'
import { withDocumentRoom } from '#collab/pool.js'
import { staticOpProblems } from '#edit/static-checks.js'

import type { ToolServer } from './guard.js'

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
import {
  folderRowText,
  type RowTarget,
  resolveTreeRow,
  targetOf,
  unknownRowText,
} from './resolve-row.js'
import { jsonResult, ToolError } from './result.js'
import { type TreeKind, TreeKindSchema } from './tree-kind.js'
import { selectVariant, variantsOf } from './variants/resolve.js'

const DESCRIPTION = editDescription('one document', 'get_document')

const InputSchema = z.object({
  rowId: z.string().describe('Tree row id, as returned by find_documents.'),
  kind: TreeKindSchema.optional(),
  variant: z
    .string()
    .optional()
    .describe(
      'Variant id to edit, from the `variants` get_document reports. Omit for the variant the editor opens.',
    ),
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

async function resolveTarget(
  deps: EditDocumentDeps,
  rowId: string,
  kind: TreeKind,
  variant: string | undefined,
) {
  const node = await resolveTreeRow(deps.gql, rowId, kind)
  if (!node) throw new ToolError(unknownRowText(kind, rowId))
  const target = targetOf(node)
  if (!target) throw new ToolError(folderRowText(rowId))
  if (!variant) return target
  return {
    ...target,
    variantId: selectVariant(variantsOf(node), variant, target.variantId),
  }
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
    (ydoc, editing) =>
      applyHeld(editing, ops, () =>
        applyBatch(
          createPageDocument({
            ydoc,
            registry: deps.schemaRegistry,
            // The DOCUMENT id, not the room's variant id; they diverge once a document has several variants.
            documentId: target.documentId,
            documentTypeRegistry: deps.documentTypeRegistry,
          }),
          deps,
          ops,
          resolutions,
        ),
      ),
  )
}

async function runEdit(deps: EditDocumentDeps, input: EditInput) {
  const staticProblems = staticOpProblems(input.ops, deps.components)
  if (staticProblems.length > 0) return problemReport(staticProblems)

  const kind = input.kind ?? 'page'
  // Both land before the room opens: an unreadable symbol reference would otherwise fabricate an empty subdoc.
  const [inputs, target] = await Promise.all([
    resolveEditInputs(deps, input.ops),
    resolveTarget(deps, input.rowId, kind, input.variant),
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
