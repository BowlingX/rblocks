import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import { applyFormChange, type PendingForm } from '@rblocks/core/cms/forms'
import { zodIssuesOf } from '@rblocks/core/schema'

import type { FormIssue, JsonValue } from '#protocol'

import { requireNodeForm } from './node-form.js'

type Doc = PageDocument<SchemaRegistry>

type FormPath = readonly (string | number)[]

type ProxyTarget = Record<string, unknown>

/** The issues of a node's props against its schema, refinements included. */
export function validateNode(
  doc: Doc,
  nodeId: string,
  value: Record<string, JsonValue>,
): FormIssue[] {
  return zodIssuesOf(requireNodeForm(doc, nodeId).schema.props, value)
}

/**
 * Writes props edited in native's inspector. Edits to one field in a row
 * merge into one undo step, as typing does; an edit elsewhere starts a new
 * one. An invalid value is held back per node until a valid one merges the
 * form over edits made elsewhere meanwhile.
 */
export function createNodeWriter(doc: Doc) {
  const pending = new Map<string, PendingForm>()
  let lastEdit: string | null = null
  const captureFrom = (edit: string) => {
    if (edit !== lastEdit) doc.undoManager.stopCapturing()
    lastEdit = edit
  }
  return {
    update(
      nodeId: string,
      value: Record<string, JsonValue>,
      path: FormPath | null,
    ) {
      const issues = validateNode(doc, nodeId, value)
      captureFrom(JSON.stringify([nodeId, path]))
      let next: PendingForm | null = null
      doc.ydoc.transact(() => {
        next = applyFormChange(doc.getNodeProps(nodeId) as ProxyTarget | null, {
          formData: value,
          valid: issues.length === 0,
          path: path ?? undefined,
          pending: pending.get(nodeId) ?? null,
        })
      })
      if (next) pending.set(nodeId, next)
      else pending.delete(nodeId)
      return { issues, pending: next !== null }
    },
  }
}
