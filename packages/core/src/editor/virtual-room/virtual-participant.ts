import * as Y from 'yjs'

import type { PageDocument, SchemaRegistry } from '#cms'
import type { AwarenessUser, EditingPresence } from '#sync/awareness'

import { createPageDocument } from '#cms'
import { createEditingPresence, EDITING_ROOT_DOC } from '#sync/awareness'

import type { VirtualAwareness } from './virtual-awareness.js'

import { getActiveEditorStore } from '../editor-store-context.js'
import { anchorCanvasPoint } from '../presence/pointer-anchor.js'
import { publishPointer } from '../presence/pointer-presence.js'

export interface VirtualParticipantConfig {
  id: string
  user: AwarenessUser
}

/** A point in the canvas's content pixels. */
export interface VirtualPoint {
  x: number
  y: number
}

export interface VirtualParticipant {
  readonly id: string
  readonly user: AwarenessUser
  readonly clientId: number
  readonly ydoc: Y.Doc
  readonly doc: PageDocument<SchemaRegistry>
  readonly presence: EditingPresence
  readonly pointer: {
    publish: (point: VirtualPoint | null) => void
    last: () => VirtualPoint | null
  }
  publishUser: () => void
  destroy: () => void
}

export function createVirtualParticipant(options: {
  config: VirtualParticipantConfig
  registry: SchemaRegistry
  documentId: string
  awareness: VirtualAwareness
}): VirtualParticipant {
  const { config, registry, documentId, awareness } = options

  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry, documentId })
  const view = awareness.clientView(ydoc.clientID)
  const presence = createEditingPresence(view)

  let lastPoint: VirtualPoint | null = null

  return {
    id: config.id,
    user: config.user,
    clientId: ydoc.clientID,
    ydoc,
    doc,
    presence,
    pointer: {
      publish(point) {
        lastPoint = point
        const anchor =
          point && anchorCanvasPoint(getActiveEditorStore().getState(), point)
        publishPointer(view, anchor && { ...anchor, doc: EDITING_ROOT_DOC })
      },
      last: () => lastPoint,
    },
    publishUser() {
      view.setLocalStateField('user', config.user)
    },
    destroy() {
      presence.dispose()
      awareness.setRemoteState(ydoc.clientID, null)
      doc.destroy()
      ydoc.destroy()
    },
  }
}
