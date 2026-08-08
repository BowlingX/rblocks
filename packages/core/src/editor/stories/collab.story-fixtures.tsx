'use client'

import { useEffect, useMemo, useState } from 'react'

import type { HocuspocusProvider } from '@hocuspocus/provider'

import { HocuspocusRoomContext } from '@hocuspocus/provider-react'
import * as Y from 'yjs'

import type { ComponentRegistry, PageDocument, SchemaRegistry } from '#cms'
import type { VirtualAwareness } from '#editor/virtual-room'

import { createPageDocument } from '#cms'
import { Editor } from '#editor'
import { createVirtualAwareness } from '#editor/virtual-room'

import { storyComponentRegistry, storyRegistry } from './dnd.story-fixtures.js'

export function createBannerDoc() {
  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry: storyRegistry })
  const bannerId = doc.addNode('root', 'banner', { text: 'Banner' })
  doc.setNodeName(bannerId, 'Banner')
  return doc
}

let activeAwareness: VirtualAwareness | null = null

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
  const [awareness] = useState(() => createVirtualAwareness(1))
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
