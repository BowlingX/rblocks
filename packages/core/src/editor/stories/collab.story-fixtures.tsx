'use client'

import { useEffect, useMemo, useState } from 'react'

import type { HocuspocusProvider } from '@hocuspocus/provider'

import { HocuspocusRoomContext } from '@hocuspocus/provider-react'
import * as Y from 'yjs'

import type { ComponentRegistry, PageDocument, SchemaRegistry } from '#cms'

import { createPageDocument } from '#cms'
import { Editor } from '#editor'

import { storyComponentRegistry, storyRegistry } from './dnd.story-fixtures.js'

export function createBannerDoc() {
  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry: storyRegistry })
  const bannerId = doc.addNode('root', 'banner', { text: 'Banner' })
  doc.setNodeName(bannerId, 'Banner')
  return doc
}

type StubState = Record<string, unknown>

interface StubChange {
  added: number[]
  updated: number[]
  removed: number[]
}

type StubChangeHandler = (change: StubChange, origin: unknown) => void

export function createAwarenessStub(clientID: number) {
  const states = new Map<number, StubState>([[clientID, {}]])
  const handlers = new Set<StubChangeHandler>()
  const emit = (change: StubChange) => {
    for (const handler of handlers) handler(change, 'stub')
  }
  return {
    clientID,
    getLocalState: () => states.get(clientID) ?? null,
    setLocalState: (state: StubState) => {
      states.set(clientID, state)
      emit({ added: [], updated: [clientID], removed: [] })
    },
    setLocalStateField: (field: string, value: unknown) => {
      const local = states.get(clientID) ?? {}
      states.set(clientID, { ...local, [field]: value })
      emit({ added: [], updated: [clientID], removed: [] })
    },
    getStates: () => states,
    setRemoteState: (clientId: number, state: StubState | null) => {
      const known = states.has(clientId)
      if (state) states.set(clientId, state)
      else states.delete(clientId)
      emit(
        state
          ? {
              added: known ? [] : [clientId],
              updated: known ? [clientId] : [],
              removed: [],
            }
          : { added: [], updated: [], removed: [clientId] },
      )
    },
    on: (_event: 'change', handler: StubChangeHandler) => {
      handlers.add(handler)
    },
    off: (_event: 'change', handler: StubChangeHandler) => {
      handlers.delete(handler)
    },
  }
}

export type AwarenessStub = ReturnType<typeof createAwarenessStub>

let activeAwareness: AwarenessStub | null = null

export function getActiveAwareness() {
  if (!activeAwareness) throw new Error('Awareness stub not mounted')
  return activeAwareness
}

export interface CollabEditorStoryProps {
  doc: PageDocument<SchemaRegistry>
  registry?: ComponentRegistry<SchemaRegistry>
}

export function CollabEditorStory({
  doc,
  registry = storyComponentRegistry,
}: CollabEditorStoryProps) {
  const [awareness] = useState(() => createAwarenessStub(1))
  const context = useMemo(
    () => ({ provider: { awareness } as unknown as HocuspocusProvider }),
    [awareness],
  )
  useEffect(() => {
    activeAwareness = awareness
    return () => {
      if (activeAwareness === awareness) activeAwareness = null
    }
  }, [awareness])
  return (
    <HocuspocusRoomContext.Provider value={context}>
      <Editor registry={registry} doc={doc} />
    </HocuspocusRoomContext.Provider>
  )
}
