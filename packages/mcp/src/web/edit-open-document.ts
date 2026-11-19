import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'
import type {
  EditingPresence,
  EditingTarget,
} from '@rblocks/core/sync/awareness'

import { isEqual } from 'es-toolkit'
import * as z from 'zod'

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

import { invalidArguments } from './tool-call.js'

const AGENT_VIA = 'WebMCP'

export const EDIT_OPEN_DOCUMENT_DESCRIPTION = editDescription(
  'the document open in the editor',
  'get_open_document',
  'get_open_document_nodes',
)

export const EditOpenDocumentInput = z.strictObject({ ops: EditOpsSchema })

interface OpenTarget {
  doc: PageDocument<SchemaRegistry>
  identity: Record<string, string | null>
}

export interface OpenDocumentEditDeps extends EditContext {
  editing: EditingPresence
  isReady: () => boolean
  /** The document open right now; the editor may navigate while inputs resolve. */
  current: () => OpenTarget
}

const stillOpen = (deps: OpenDocumentEditDeps, target: OpenTarget) => {
  const now = deps.current()
  return (
    deps.isReady() &&
    now.doc === target.doc &&
    isEqual(now.identity, target.identity)
  )
}

const viaAgent = (target: EditingTarget): EditingTarget => ({
  ...target,
  via: AGENT_VIA,
})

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

  const target = deps.current()
  const inputs = await resolveEditInputs(deps, ops)
  if (inputs.problems.length > 0) return problemReport(inputs.problems)
  if (!stillOpen(deps, target)) {
    return errorResult(
      'The open document changed while the edit was being checked; read it again with get_open_document and retry.',
    )
  }

  const outcome = applyHeld(
    deps.editing,
    ops,
    () =>
      asOneUndoStep(target.doc, () =>
        applyBatch(target.doc, deps, ops, inputs.resolutions),
      ),
    viaAgent,
  )
  if (outcome.problems.length > 0) return problemReport(outcome.problems)

  return jsonResult({ ...target.identity, ...outcomeFields(ops, outcome) })
}
