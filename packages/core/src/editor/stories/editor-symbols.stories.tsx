'use client'

import type { ReactNode } from 'react'

import { expect, within } from 'storybook/test'
import * as Y from 'yjs'

import type { SchemaRegistry } from '#cms/document.js'

import preview from '#.storybook/preview'
import {
  createPageDocument,
  type ComponentRegistry,
  type PageDocument,
} from '#cms'
import { SymbolTrashContext } from '#cms/symbol-tree'
import { defineComponent, field } from '#schema'
import { pm } from '#tiptap/__fixtures__/pm-builder.js'

import { Editor } from '../editor.js'
import { waitForCanvasIframe } from '../richtext/__fixtures__/canvas-play.js'

const navLinkSchema = defineComponent({
  type: 'navLink',
  displayLabel: 'Nav Link',
  props: field.object({
    label: field.string({ label: 'Label' }),
    href: field.string({ label: 'URL' }),
  }),
  defaultValues: () => ({ label: 'Link', href: '#' }),
})

const navigationSchema = defineComponent({
  type: 'navigation',
  displayLabel: 'Navigation',
  props: field.object({
    logo: field.string({ label: 'Logo Text' }),
  }),
  defaultValues: () => ({ logo: 'MySite' }),
  slots: {
    links: { label: 'Links', allowedTypes: [navLinkSchema] },
  },
})

const headerSchema = defineComponent({
  type: 'header',
  displayLabel: 'Header',
  props: field.object({
    sticky: field.boolean({ label: 'Sticky' }).default(true),
  }),
  slots: {
    content: { label: 'Content', allowedTypes: [navigationSchema] },
  },
})

const footerSectionSchema = defineComponent({
  type: 'footerSection',
  displayLabel: 'Footer Section',
  props: field.object({
    title: field.string({ label: 'Title' }),
  }),
  defaultValues: () => ({ title: 'Section' }),
  slots: {
    links: { label: 'Links', allowedTypes: [navLinkSchema] },
  },
})

const footerSchema = defineComponent({
  type: 'footer',
  displayLabel: 'Footer',
  props: field.object({
    copyright: field.string({ label: 'Copyright' }),
  }),
  defaultValues: () => ({ copyright: '© 2026 MySite' }),
  slots: {
    sections: { label: 'Sections', allowedTypes: [footerSectionSchema] },
  },
})

const textBlockSchema = defineComponent({
  type: 'textBlock',
  displayLabel: 'Text Block',
  props: field.object({
    headline: field.richtext({
      label: 'Headline',
      singleBlock: { tag: 'heading' },
    }),
    text: field.richtext({ label: 'Text' }),
  }),
})

const storyRegistry = {
  header: headerSchema,
  footer: footerSchema,
  navigation: navigationSchema,
  navLink: navLinkSchema,
  footerSection: footerSectionSchema,
  textBlock: textBlockSchema,
} satisfies SchemaRegistry

function NavLink({ label, href }: { label: string; href: string }) {
  return (
    <a
      href={href}
      style={{
        color: 'inherit',
        textDecoration: 'none',
        padding: '4px 12px',
        fontSize: 14,
      }}
    >
      {label}
    </a>
  )
}

function Navigation({
  logo,
  slots,
}: {
  logo: string
  slots: { links: ReactNode }
}) {
  return (
    <nav
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 24,
        padding: '0 24px',
        width: '100%',
      }}
    >
      <strong style={{ fontSize: 18, marginRight: 'auto' }}>{logo}</strong>
      <div style={{ display: 'flex', gap: 8 }}>{slots.links}</div>
    </nav>
  )
}

function Header({ slots }: { sticky: boolean; slots: { content: ReactNode } }) {
  return (
    <header
      style={{
        borderBottom: '1px solid #e5e7eb',
        padding: '12px 0',
        background: '#fff',
      }}
    >
      {slots.content}
    </header>
  )
}

function FooterSection({
  title,
  slots,
}: {
  title: string
  slots: { links: ReactNode }
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <strong style={{ fontSize: 14, color: '#374151' }}>{title}</strong>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 4,
          fontSize: 13,
          color: '#6b7280',
        }}
      >
        {slots.links}
      </div>
    </div>
  )
}

function Footer({
  copyright,
  slots,
}: {
  copyright: string
  slots: { sections: ReactNode }
}) {
  return (
    <footer
      style={{
        borderTop: '1px solid #e5e7eb',
        padding: '32px 24px 16px',
        background: '#f9fafb',
      }}
    >
      <div style={{ display: 'flex', gap: 48, marginBottom: 24 }}>
        {slots.sections}
      </div>
      <div style={{ fontSize: 12, color: '#9ca3af' }}>{copyright}</div>
    </footer>
  )
}

function TextBlock({
  headline,
  text,
}: {
  headline: ReactNode
  text: ReactNode
}) {
  return (
    <section style={{ padding: '32px 24px' }}>
      <div style={{ marginBottom: 16 }}>{headline}</div>
      <div style={{ color: '#374151', lineHeight: 1.7 }}>{text}</div>
    </section>
  )
}

const storyComponentRegistry: ComponentRegistry<typeof storyRegistry> = {
  header: { schema: headerSchema, component: Header },
  footer: { schema: footerSchema, component: Footer },
  navigation: { schema: navigationSchema, component: Navigation },
  navLink: { schema: navLinkSchema, component: NavLink },
  footerSection: { schema: footerSectionSchema, component: FooterSection },
  textBlock: { schema: textBlockSchema, component: TextBlock },
}

type StoryDoc = PageDocument<typeof storyRegistry>

function addLinks(doc: StoryDoc, slotId: string, links: [string, string][]) {
  for (const [label, href] of links) {
    doc.addNode(slotId, 'navLink', { label, href })
  }
}

function extractSymbol(doc: StoryDoc, nodeId: string, name: string) {
  const { symbolId } = doc.createSymbolFromNode(nodeId)
  createPageDocument({
    ydoc: doc.getSymbolDoc(symbolId)!,
    registry: storyRegistry,
  }).setName(name)
  return symbolId
}

function createSymbolEditorDocument() {
  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry: storyRegistry })

  const headerId = doc.addNode('root', 'header', { sticky: true })
  const navId = doc.addNode(`${headerId}:content`, 'navigation', {
    logo: 'MySite',
  })
  addLinks(doc, `${navId}:links`, [
    ['Home', '/'],
    ['About', '/about'],
    ['Blog', '/blog'],
    ['Contact', '/contact'],
  ])

  doc.addNode('root', 'textBlock', {
    headline: pm.doc(pm.h(1, 'Welcome to MySite')),
    text: pm.doc(
      pm.p(
        'This is a demo page showcasing the symbol system. The header and footer are reusable symbols that can be shared across pages.',
      ),
      pm.p(
        'Try selecting the header or footer in the outline — they are symbol references. Double-clicking would open them in their own editing context.',
      ),
    ),
  })

  const footerId = doc.addNode('root', 'footer', {
    copyright: '© 2026 MySite. All rights reserved.',
  })
  const product = doc.addNode(`${footerId}:sections`, 'footerSection', {
    title: 'Product',
  })
  addLinks(doc, `${product}:links`, [
    ['Features', '/features'],
    ['Pricing', '/pricing'],
    ['Docs', '/docs'],
  ])
  const company = doc.addNode(`${footerId}:sections`, 'footerSection', {
    title: 'Company',
  })
  addLinks(doc, `${company}:links`, [
    ['About', '/about'],
    ['Blog', '/blog'],
    ['Careers', '/careers'],
  ])

  doc.setName('Page')
  extractSymbol(doc, headerId, 'Header')
  const footerSymbolId = extractSymbol(doc, footerId, 'Footer')

  return { ydoc, doc, footerSymbolId }
}

const { doc: editorDoc, footerSymbolId } = createSymbolEditorDocument()
const isFooterTrashed = (symbolId: string) => symbolId === footerSymbolId

const meta = preview.meta({
  title: 'Editor/Symbols',
  parameters: {
    layout: 'fullscreen',
  },
})

export const Default = meta.story({
  render: () => <Editor registry={storyComponentRegistry} doc={editorDoc} />,
})

/** A ref to a symbol in the trash shows a placeholder on the canvas and is marked in the outline. */
export const InTrash = meta.story({
  render: () => (
    <SymbolTrashContext value={isFooterTrashed}>
      <Editor registry={storyComponentRegistry} doc={editorDoc} />
    </SymbolTrashContext>
  ),
  play: async ({ canvasElement }) => {
    const iframe = await waitForCanvasIframe(canvasElement)
    const frame = within(iframe.contentDocument!.body)
    await expect(await frame.findByText('Symbol in Trash')).toBeVisible()
    await expect(frame.queryByText(/All rights reserved/u)).toBeNull()
  },
})
