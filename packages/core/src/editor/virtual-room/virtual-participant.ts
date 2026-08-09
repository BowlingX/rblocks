import * as Y from 'yjs'

import type { PageDocument, SchemaRegistry } from '#cms'
import type { AwarenessUser, EditingPresence } from '#sync/awareness'

import { createPageDocument } from '#cms'
import { createEditingPresence, EDITING_ROOT_DOC } from '#sync/awareness'

import type { VirtualAwareness } from './virtual-awareness.js'

import { publishPointer } from '../presence/pointer-presence.js'

export interface VirtualParticipantConfig {
  id: string
  user: AwarenessUser
}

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
        publishPointer(view, point ? { ...point, doc: EDITING_ROOT_DOC } : null)
      },
      last: () => lastPoint,
    },
    publishUser() {
      view.setLocalStateField('user', config.user)
    },
    destroy() {
      presence.dispose()
      awareness.setRemoteState(ydoc.clientID, null)
      doc.undoManager.destroy()
      ydoc.destroy()
    },
  }
}
