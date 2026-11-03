import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import { createFormSession, type FormSession } from '@rblocks/core/cms/forms'
import { getOrCreate } from '@rblocks/core/internal/utils/get-or-create.js'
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
 * Writes props edited in native's inspector through one form session per
 * node, as the web's props form does: an invalid value is held back until a
 * valid one merges the form over edits made elsewhere meanwhile. `clear`
 * drops what is held back; `subscribe` hears every write.
 */
export function createNodeWriter(doc: Doc) {
  const sessions = new Map<string, FormSession>()
  const listeners = new Set<() => void>()
  return {
    update(
      nodeId: string,
      value: Record<string, JsonValue>,
      path: FormPath | null,
    ) {
      const issues = validateNode(doc, nodeId, value)
      const session = getOrCreate(sessions, nodeId, createFormSession)
      let pending = false
      doc.ydoc.transact(() => {
        pending = session.change(
          doc.getNodeProps(nodeId) as ProxyTarget | null,
          {
            formData: value,
            valid: issues.length === 0,
            path: path ?? undefined,
          },
        )
      })
      for (const listener of listeners) listener()
      return { issues, pending }
    },
    pendingOf: (nodeId: string) => sessions.get(nodeId)?.formData() ?? null,
    clear: () => sessions.clear(),
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

export type NodeWriter = ReturnType<typeof createNodeWriter>
