import {
  createElement,
  type ReactNode,
  type Ref,
  useImperativeHandle,
  useState,
} from 'react'

import {
  type ComponentRegistry,
  createPageDocument,
  type PageDocument,
  type SchemaRegistry,
} from '@rblocks/core/cms'
import { productsInput } from '@rblocks/core/internal/cms/__tests__/static-render-fixtures.jsx'
import {
  bannerSchema,
  storyComponentRegistry,
  storyRegistry,
} from '@rblocks/core/internal/editor/stories/dnd.story-fixtures.jsx'
import { pm } from '@rblocks/core/internal/tiptap/__fixtures__/pm-builder.js'
import {
  defineComponent,
  defineDocument,
  editorApi,
  field,
} from '@rblocks/core/schema'
import {
  AlignCenter,
  AlignLeft,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Megaphone,
} from 'lucide-react'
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

const linesSchema = defineComponent({
  type: 'lines',
  displayLabel: 'Lines',
  props: field.object({
    items: field.array(
      field.object({
        body: field.richtext({
          label: 'Line',
          singleBlock: { tag: 'paragraph' },
        }),
      }),
      { label: 'Lines' },
    ),
  }),
})

const priceSchema = defineComponent({
  type: 'price',
  displayLabel: 'Price',
  props: field.object({
    product: field.external(productsInput),
  }),
})

type PanelApi = {
  nextSlide(): void
  slide(): number
}

const panelSchema = defineComponent({
  type: 'panel',
  displayLabel: 'Panel',
  props: field.object({
    title: field.string({ label: 'Title' }),
    open: field.boolean({ label: 'Open' }),
    paddingTop: field
      .number({ label: 'Padding top', unit: 'px' })
      .min(0)
      .max(64)
      .multipleOf(4),
  }),
  editor: {
    api: editorApi<PanelApi>(),
    spacing: [{ field: 'paddingTop', side: 'top' }],
    actions: [
      {
        id: 'toggle',
        label: 'Toggle panel',
        icon: ({ open }) => createElement(open ? ChevronUp : ChevronDown),
        run: ({ props }) => {
          props.open = !props.open
        },
      },
      {
        id: 'next',
        label: 'Next slide',
        icon: createElement(ChevronRight),
        run: ({ api }) => api.nextSlide(),
        disabled: (_, api) => api.slide() >= 2,
      },
      {
        id: 'reset',
        label: 'Reset title',
        run: ({ props }) => {
          props.title = 'Panel'
        },
        disabled: ({ title }) => title === 'Panel',
      },
    ],
  },
})

interface PanelProps {
  title: string
  open: boolean
  paddingTop: number
  editorApiRef?: Ref<PanelApi>
}

function Panel({ title, open, paddingTop, editorApiRef }: PanelProps) {
  const [slide, setSlide] = useState(0)
  useImperativeHandle(
    editorApiRef,
    () => ({ nextSlide: () => setSlide((at) => at + 1), slide: () => slide }),
    [slide],
  )
  return createElement(
    'section',
    { style: { padding: 16, paddingTop } },
    createElement('h3', null, title),
    open ? createElement('p', null, `Slide ${slide + 1}`) : null,
  )
}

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

function Lines({ items }: { items: { __id?: string; body: ReactNode }[] }) {
  return createElement(
    'ul',
    null,
    items.map((item, index) =>
      createElement('li', { key: item.__id ?? index }, item.body),
    ),
  )
}

function Price({ product }: { product: unknown }) {
  return createElement('p', null, typeof product === 'string' ? product : '')
}

/** The editor's story schemas, the banner with its own tree icon, a quote with richtext fields, a list of richtext lines, a price loaded from `products` and a panel with editor actions, an editor api and a spacing knob. */
export const demoSchemas = {
  ...storyRegistry,
  banner: iconBannerSchema,
  quote: quoteSchema,
  lines: linesSchema,
  price: priceSchema,
  panel: panelSchema,
}

export const demoRegistry: ComponentRegistry<typeof demoSchemas> = {
  ...storyComponentRegistry,
  banner: { ...storyComponentRegistry.banner, schema: iconBannerSchema },
  quote: { schema: quoteSchema, component: Quote },
  lines: { schema: linesSchema, component: Lines },
  price: { schema: priceSchema, component: Price },
  panel: { schema: panelSchema, component: Panel },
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

/** The text of the first block of a richtext field. */
export function firstText(
  doc: Pick<PageDocument<SchemaRegistry>, 'getRichTextFragment'>,
  nodeId: string,
  fieldPath: string,
) {
  const block = doc.getRichTextFragment(nodeId, fieldPath)!.get(0)
  return (block as Y.XmlElement).get(0) as Y.XmlText
}

const notesSchema = defineComponent({
  type: 'notes',
  displayLabel: 'Notes',
  props: field.object({
    notes: field.array(field.richtext({ label: 'Note' }), { label: 'Notes' }),
    items: field.array(
      field.object({
        body: field.richtext({ label: 'Line' }),
        tags: field.array(field.string({ label: 'Tag' }), { label: 'Tags' }),
      }),
      { label: 'Lines' },
    ),
    title: field.string({ label: 'Title' }).min(2),
  }),
})

/** Two richtext notes without ids of their own, two lines with tags and a title of two characters or more, in a registry of its own; nothing to undo yet. */
export function createNotesDocument() {
  const doc = createPageDocument({
    ydoc: new Y.Doc(),
    registry: { notes: notesSchema },
  })
  const notes = doc.addNode('root', 'notes', {
    notes: [pm.doc(pm.p('First note')), pm.doc(pm.p('Second note'))],
    items: [
      { body: pm.doc(pm.p('Alpha')), tags: ['a', 'b'] },
      { body: pm.doc(pm.p('Bravo')), tags: ['c'] },
    ],
    title: 'Notes',
  })
  doc.undoManager.clear()
  return { doc, ids: { notes } }
}

/** A list of two richtext lines; nothing to undo yet. */
export function createLinesDocument() {
  const doc = createPageDocument({ ydoc: new Y.Doc(), registry: demoSchemas })
  const lines = doc.addNode('root', 'lines', {
    items: [{ body: pm.doc(pm.p('Alpha')) }, { body: pm.doc(pm.p('Bravo')) }],
  })
  doc.undoManager.clear()
  return { doc, ids: { lines } }
}

/** The document types of the demo site: an article with properties and a landing page without any. */
export const demoDocumentTypes = {
  article: defineDocument({
    type: 'article',
    displayLabel: 'Article',
    treeIcon: createElement(Megaphone),
    meta: field.object({
      title: field.string({ label: 'Title' }).min(2),
      teaser: field
        .richtext({ label: 'Teaser', singleBlock: { tag: 'paragraph' } })
        .optional(),
      sections: field.array(
        field.object({ body: field.richtext({ label: 'Body' }) }),
        { label: 'Sections' },
      ),
    }),
    defaultMeta: () => ({ title: 'Untitled' }),
  }),
  landing: defineDocument({ type: 'landing', meta: field.object({}) }),
}

/** An empty document of `type`; nothing to undo yet. */
function createTypedDocument(type: keyof typeof demoDocumentTypes) {
  const doc = createPageDocument({
    ydoc: new Y.Doc(),
    registry: demoSchemas,
    documentTypeRegistry: demoDocumentTypes,
  })
  doc.getMeta().set('type', type)
  doc.undoManager.clear()
  return { doc, ids: {} }
}

/** An article whose properties were never set. */
export function createBlankArticle() {
  return createTypedDocument('article')
}

/** An article with a title, two sections and no teaser; nothing to undo yet. */
export function createArticleDocument() {
  const article = createBlankArticle()
  Object.assign(article.doc.getMetaFieldsProxy(), {
    title: 'Launch',
    sections: [
      { body: pm.doc(pm.p('Alpha')) },
      { body: pm.doc(pm.p('Bravo')) },
    ],
  })
  article.doc.undoManager.clear()
  return article
}

/** A banner turned into a symbol, in a document whose id differs from its ydoc's guid as a stored page's does; nothing to undo yet. */
export function createSymbolDocument() {
  const doc = createPageDocument({
    ydoc: new Y.Doc(),
    registry: demoSchemas,
    documentId: 'stored-page',
  })
  const shared = doc.addNode('root', 'banner', { text: 'Shared banner' })
  const { refNodeId } = doc.createSymbolFromNode(shared)
  doc.undoManager.clear()
  return { doc, ids: { symbolRef: refNodeId } }
}

/** A price of the product with SKU `A`; nothing to undo yet. */
export function createPriceDocument() {
  const doc = createPageDocument({ ydoc: new Y.Doc(), registry: demoSchemas })
  const price = doc.addNode('root', 'price', { product: { sku: 'A' } })
  doc.undoManager.clear()
  return { doc, ids: { price } }
}

/** A closed panel titled Offers with a top padding of 16 in a container; nothing to undo yet. */
export function createPanelDocument() {
  const doc = createPageDocument({ ydoc: new Y.Doc(), registry: demoSchemas })
  const container = doc.addNode('root', 'container', { title: 'Panels' })
  const panel = doc.addNode(`${container}:items`, 'panel', {
    title: 'Offers',
    open: false,
    paddingTop: 16,
  })
  doc.undoManager.clear()
  return { doc, ids: { container, panel } }
}
