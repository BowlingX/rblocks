import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'
import type {
  EditingPresence,
  EditingTarget,
} from '@rblocks/core/sync/awareness'

import { z } from 'zod'

import { staticOpProblems } from '#edit/static-checks.js'
import {
  applyBatch,
  applyHeld,
  type EditContext,
  editDescription,
  EditOpsSchema,
  outcomeFields,
  problemReport,
  resolveEditInputs,
} from '#tools/edit-core.js'
import { errorResult, jsonResult } from '#tools/result.js'

import { invalidArguments } from './arguments.js'

const AGENT_VIA = 'WebMCP'

export const EDIT_OPEN_DOCUMENT_DESCRIPTION = editDescription(
  'the document open in the editor',
  'get_open_document',
)

export const EditOpenDocumentInput = z.object({ ops: EditOpsSchema })

export interface OpenDocumentEditDeps extends EditContext {
  doc: PageDocument<SchemaRegistry>
  editing: EditingPresence
  isReady: () => boolean
  identity: () => Record<string, string | null>
}

const viaAgent = (target: EditingTarget): EditingTarget => ({
  ...target,
  via: AGENT_VIA,
})

/** One undo step, apart from the user's own typing. */
function asOneUndoStep<T>(doc: PageDocument<SchemaRegistry>, apply: () => T) {
  doc.undoManager.stopCapturing()
  try {
    return apply()
  } finally {
    doc.undoManager.stopCapturing()
  }
}

export async function runOpenDocumentEdit(
  deps: OpenDocumentEditDeps,
  input: unknown,
) {
  const parsed = EditOpenDocumentInput.safeParse(input)
  if (!parsed.success) return invalidArguments(parsed.error)
  if (!deps.isReady()) {
    return errorResult('The open document is still syncing; retry in a moment.')
  }
  const { ops } = parsed.data
  const staticProblems = staticOpProblems(ops, deps.components)
  if (staticProblems.length > 0) return problemReport(staticProblems)

  const inputs = await resolveEditInputs(deps, ops)
  if (inputs.problems.length > 0) return problemReport(inputs.problems)

  const outcome = applyHeld(
    deps.editing,
    ops,
    () =>
      asOneUndoStep(deps.doc, () =>
        applyBatch(deps.doc, deps, ops, inputs.resolutions),
      ),
    viaAgent,
  )
  if (outcome.problems.length > 0) return problemReport(outcome.problems)

  return jsonResult({ ...deps.identity(), ...outcomeFields(ops, outcome) })
}
