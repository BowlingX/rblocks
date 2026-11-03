import { createElement, type ReactNode } from 'react'

import { type ComponentRegistry, createPageDocument } from '@rblocks/core/cms'
import {
  bannerSchema,
  storyComponentRegistry,
  storyRegistry,
} from '@rblocks/core/internal/editor/stories/dnd.story-fixtures.jsx'
import { pm } from '@rblocks/core/internal/tiptap/__fixtures__/pm-builder.js'
import { defineComponent, field } from '@rblocks/core/schema'
import { AlignCenter, AlignLeft, Megaphone } from 'lucide-react'
import * as Y from 'yjs'

const iconBannerSchema = { ...bannerSchema, treeIcon: createElement(Megaphone) }

const quoteSchema = defineComponent({
  type: 'quote',
  displayLabel: 'Quote',
  props: field.object({
    heading: field.richtext({
      label: 'Heading',
      singleBlock: { tag: 'heading' },
    }),
    body: field.richtext({ label: 'Body' }),
    note: field.richtext({ label: 'Note' }),
    align: field.enum({
      label: 'Alignment',
      options: [
        { value: 'start', label: createElement(AlignLeft) },
        { value: 'center', label: createElement(AlignCenter) },
      ],
    }),
    author: field.string({ label: 'Author' }).min(2),
  }),
})

interface QuoteProps {
  heading: ReactNode
  body: ReactNode
  note: ReactNode
  author: string
}

function Quote({ heading, body, note, author }: QuoteProps) {
  return createElement(
    'blockquote',
    { style: { margin: 0, padding: 16 } },
    heading,
    body,
    note,
    createElement('footer', null, author),
  )
}

/** The editor's story schemas, the banner with its own tree icon, and a quote with richtext fields. */
export const demoSchemas = {
  ...storyRegistry,
  banner: iconBannerSchema,
  quote: quoteSchema,
}

export const demoRegistry: ComponentRegistry<typeof demoSchemas> = {
  ...storyComponentRegistry,
  banner: { ...storyComponentRegistry.banner, schema: iconBannerSchema },
  quote: { schema: quoteSchema, component: Quote },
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

/** A quote with a heading, a two paragraph body and an empty note; nothing to undo yet. */
export function createQuoteDocument() {
  const doc = createPageDocument({ ydoc: new Y.Doc(), registry: demoSchemas })
  const quote = doc.addNode('root', 'quote', {
    heading: pm.doc(pm.h(2, 'Quoted heading')),
    body: pm.doc(pm.p('Hello brave world'), pm.p('Second paragraph')),
    note: pm.doc(),
    align: 'start',
    author: 'Ada',
  })
  doc.undoManager.clear()
  return { doc, ids: { quote } }
}
