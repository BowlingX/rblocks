import { createElement } from 'react'

import { type ComponentRegistry, createPageDocument } from '@rblocks/core/cms'
import {
  bannerSchema,
  storyComponentRegistry,
  storyRegistry,
} from '@rblocks/core/internal/editor/stories/dnd.story-fixtures.jsx'
import { Megaphone } from 'lucide-react'
import * as Y from 'yjs'

const iconBannerSchema = { ...bannerSchema, treeIcon: createElement(Megaphone) }

/** The editor's story schemas, the banner with its own tree icon. */
export const demoSchemas = { ...storyRegistry, banner: iconBannerSchema }

export const demoRegistry: ComponentRegistry<typeof demoSchemas> = {
  ...storyComponentRegistry,
  banner: { ...storyComponentRegistry.banner, schema: iconBannerSchema },
}

/** A banner, then a section holding two named cards; nothing to undo yet. */
export function createDemoDocument() {
  const doc = createPageDocument({ ydoc: new Y.Doc(), registry: demoSchemas })
  const banner = doc.addNode('root', 'banner', { text: 'Welcome' })
  const section = doc.addNode('root', 'section', { title: 'Cards' })
  const slot = `${section}:content`
  const first = doc.addNode(slot, 'card', { label: 'First card' })
  const second = doc.addNode(slot, 'card', { label: 'Second card' })
  doc.setNodeName(first, 'First card')
  doc.setNodeName(second, 'Second card')
  doc.undoManager.clear()
  return { doc, ids: { banner, section, slot, first, second } }
}
