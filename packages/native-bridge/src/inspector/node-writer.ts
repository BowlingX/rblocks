import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import { createFormSession, type FormSession } from '@rblocks/core/cms/forms'
import { getOrCreate } from '@rblocks/core/internal/utils/get-or-create.js'

import type { NativeMessages, PayloadOutput } from '#protocol'

import { validateNode } from './node-form.js'
import { withoutPreviews } from './richtext-preview.js'

type Doc = PageDocument<SchemaRegistry>

type ProxyTarget = Record<string, unknown>

type Update = PayloadOutput<NativeMessages, 'inspector.update'>

/**
 * Writes props edited in native's inspector through one form session per
 * node, as the web's props form does: an invalid value is held back until a
 * valid one merges the form over edits made elsewhere meanwhile. The form
 * takes each richtext placeholder without the text it came back with. `clear`
 * drops what is held back; `subscribe` hears every write; `updateSeq` is the
 * seq of the last update it took, also one that failed.
 */
export function createNodeWriter(doc: Doc) {
  const sessions = new Map<string, FormSession>()
  const listeners = new Set<() => void>()
  let updateSeq: number | null = null
  return {
    update({ nodeId, value, path, seq }: Update) {
      updateSeq = seq
      const formData = withoutPreviews(value)
      const issues = validateNode(doc, nodeId, formData)
      const session = getOrCreate(sessions, nodeId, createFormSession)
      let pending = false
      doc.ydoc.transact(() => {
        pending = session.change(
          doc.getNodeProps(nodeId) as ProxyTarget | null,
          {
            formData,
            valid: issues.length === 0,
            path: path ?? 'all',
          },
        )
      })
      for (const listener of listeners) listener()
      return { issues, pending }
    },
    pendingOf: (nodeId: string) => sessions.get(nodeId)?.formData() ?? null,
    updateSeq: () => updateSeq,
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
