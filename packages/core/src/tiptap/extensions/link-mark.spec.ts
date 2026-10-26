import {
  generateHTML,
  generateJSON,
  getSchema,
  type JSONContent,
} from '@tiptap/core'
import { yXmlFragmentToProseMirrorRootNode } from '@tiptap/y-tiptap'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import * as Y from 'yjs'

import { DisposableEditor } from '#tiptap/__fixtures__/disposable-editor.js'
import { populateFragment } from '#yjs/proxy/conversion.js'
import { getPmSchema } from '#yjs/proxy/pm-schema.js'

import { buildFieldPmSchema } from '../schema/index.js'
import { buildExtensions, resolveEnabledFeatures } from './extensions.js'
import {
  LINK_MARK_NAME,
  LinkMark,
  readLinkMarkAttrs,
  setLinkMark,
} from './link-mark.js'

const ASSET_ID = crypto.randomUUID()
const DOC_ID = crypto.randomUUID()

const assetLink = {
  kind: 'asset' as const,
  asset: { $asset: true as const, id: ASSET_ID, kind: 'other' as const },
  target: '_self' as const,
}

const linkedDoc = (attrs: Record<string, unknown>) => ({
  type: 'doc',
  content: [
    {
      type: 'paragraph',
      content: [
        { type: 'text', text: 'Get the ' },
        {
          type: 'text',
          text: 'brochure',
          marks: [{ type: LINK_MARK_NAME, attrs }],
        },
      ],
    },
  ],
})

const markOf = (json: JSONContent) =>
  (json.content?.[0]?.content ?? []).find((t) => t.marks?.length)?.marks?.[0]

const noLinks = () =>
  buildExtensions({ features: resolveEnabledFeatures(['bold']) })

describe('LinkMark', () => {
  it('is part of the unconditional base schema used for serialization', () => {
    const mark = getSchema(buildExtensions()).marks[LINK_MARK_NAME]
    expect(mark).toBeDefined()
    expect(mark!.spec.inclusive).toBe(false)
  })

  it('stays in the schema of a field that disables the link feature', () => {
    const schema = getSchema(noLinks())
    expect(schema.marks[LINK_MARK_NAME]).toBeDefined()
  })

  it('does not let a narrowed field destroy stored link marks', () => {
    // y-tiptap answers a mark its schema lacks by deleting the item from the
    // shared document, so hiding the button must not narrow the schema.
    const ydoc = new Y.Doc()
    const fragment = ydoc.getXmlFragment('t')
    populateFragment(
      fragment,
      linkedDoc({ kind: 'external', href: 'https://example.com' }),
    )

    const narrowed = buildFieldPmSchema({ features: ['bold'] })
    const node = yXmlFragmentToProseMirrorRootNode(fragment, narrowed)

    expect(node.textContent).toContain('brochure')
    expect(fragment.toString()).toContain('brochure')
  })

  it('applies a marker-carrying mark to the selection', () => {
    using editor = new DisposableEditor({
      extensions: buildExtensions(),
      content: '<p>Hello world</p>',
    })
    editor.commands.setTextSelection({ from: 1, to: 6 })
    expect(setLinkMark(editor, assetLink)).toBe(true)

    const paragraph = editor.getJSON().content?.[0]
    expect(paragraph?.content?.[0]).toMatchObject({
      text: 'Hello',
      marks: [
        {
          type: LINK_MARK_NAME,
          attrs: { kind: 'asset', asset: { $asset: true, id: ASSET_ID } },
        },
      ],
    })
    expect(paragraph?.content?.[1]?.marks).toBeUndefined()
  })

  it('clears the attrs the previous kind owned when the kind changes', () => {
    using editor = new DisposableEditor({
      extensions: buildExtensions(),
      content: '<p>Hello world</p>',
    })
    editor.commands.setTextSelection({ from: 1, to: 6 })
    setLinkMark(editor, assetLink)
    setLinkMark(editor, {
      kind: 'external',
      href: 'https://example.com',
      target: '_blank',
    })

    expect(markOf(editor.getJSON())?.attrs).toMatchObject({
      kind: 'external',
      href: 'https://example.com',
      asset: null,
      document: null,
    })
  })

  it('cannot apply inside code contexts', () => {
    for (const content of [
      '<p><code>hello world</code></p>',
      '<pre><code>hello world</code></pre>',
    ]) {
      using editor = new DisposableEditor({
        extensions: buildExtensions(),
        content,
      })
      editor.commands.setTextSelection({ from: 1, to: 6 })
      expect(editor.can().setMark(LINK_MARK_NAME)).toBe(false)
    }
  })

  it('unsetLink removes the whole mark from a caret inside it', () => {
    using editor = new DisposableEditor({
      extensions: buildExtensions(),
      content: linkedDoc({ kind: 'external', href: 'https://example.com' }),
    })
    editor.commands.setTextSelection(12)
    expect(editor.chain().unsetLink().run()).toBe(true)

    const texts = editor.getJSON().content?.[0]?.content ?? []
    expect(texts.some((t) => t.marks?.length)).toBe(false)
  })

  it('round-trips every kind through HTML (clipboard contract)', () => {
    const extensions = buildExtensions()
    const attrs = {
      kind: 'document',
      document: { $link: true, id: DOC_ID, slugPath: 'products/pricing' },
      target: '_blank',
      query: 'utm_source=news',
      anchor: 'plans',
    }
    const html = generateHTML(linkedDoc(attrs), extensions)
    expect(html).toContain('data-link="document"')
    expect(html).toContain('href="/products/pricing?utm_source=news#plans"')
    expect(html).toContain('rel="noopener noreferrer"')

    expect(markOf(generateJSON(html, extensions))).toMatchObject({
      type: LINK_MARK_NAME,
      attrs: {
        kind: 'document',
        document: { $link: true, id: DOC_ID, slugPath: 'products/pricing' },
        target: '_blank',
        query: 'utm_source=news',
        anchor: 'plans',
      },
    })
  })

  it('renders a document link through the configured resolver', () => {
    const attrs = {
      kind: 'document',
      document: { $link: true, id: DOC_ID, slugPath: 'index' },
    }
    const configured = buildExtensions({
      linkMark: LinkMark.configure({
        resolveDocumentHref: (value) =>
          value.slugPath === 'index' ? '/' : `/${value.slugPath}`,
      }),
    })

    expect(generateHTML(linkedDoc(attrs), configured)).toContain('href="/"')
    // Without one, core falls back to the raw slug path.
    expect(generateHTML(linkedDoc(attrs), buildExtensions())).toContain(
      'href="/index"',
    )
  })

  it('renders no href for a stored unsafe external link', () => {
    const html = generateHTML(
      linkedDoc({ kind: 'external', href: 'javascript:alert(1)' }),
      buildExtensions(),
    )
    expect(html).not.toContain('javascript:')
  })

  it('drops an unsafe href from pasted HTML', () => {
    const json = generateJSON(
      '<p><a data-link="external" href="javascript:alert(1)">x</a></p>',
      buildExtensions(),
    )
    expect(markOf(json)?.attrs?.['href']).toBeNull()
  })

  it('survives the Yjs fragment round-trip used by static serialization', () => {
    const ydoc = new Y.Doc()
    const fragment = ydoc.getXmlFragment('t')
    populateFragment(
      fragment,
      linkedDoc({
        kind: 'asset',
        asset: { $asset: true, id: ASSET_ID, kind: 'other' },
      }),
    )

    const json = yXmlFragmentToProseMirrorRootNode(
      fragment,
      getPmSchema(),
    ).toJSON() as JSONContent

    expect(markOf(json)).toMatchObject({
      type: LINK_MARK_NAME,
      attrs: { kind: 'asset', asset: { $asset: true, id: ASSET_ID } },
    })
  })
})

describe('LinkMark in a field without the link feature', () => {
  const hasLink = (editor: DisposableEditor) =>
    markOf(editor.getJSON())?.type === LINK_MARK_NAME
  const pastes = {
    URL: (editor: DisposableEditor) =>
      editor.view.pasteText('https://example.com'),
    link: (editor: DisposableEditor) =>
      editor.view.pasteHTML('<p><a href="https://example.com">site</a></p>'),
  }

  it.each([
    { paste: 'URL', links: false },
    { paste: 'link', links: false },
    { paste: 'URL', links: true },
    { paste: 'link', links: true },
  ] as const)(
    'links a pasted $paste only in a field with links (links: $links)',
    ({ paste, links }) => {
      vi.stubGlobal('ClipboardEvent', class ClipboardEvent extends Event {})
      onTestFinished(() => void vi.unstubAllGlobals())
      using editor = new DisposableEditor({
        extensions: links ? buildExtensions() : noLinks(),
        content: '<p></p>',
      })
      pastes[paste](editor)
      expect(hasLink(editor)).toBe(links)
    },
  )

  it('does not autolink a typed URL', () => {
    using editor = new DisposableEditor({
      extensions: noLinks(),
      content: '<p></p>',
    })
    editor.commands.insertContent('https://example.com ')
    expect(editor.getText()).toContain('https://example.com')
    expect(hasLink(editor)).toBe(false)
  })

  it('renders a stored link as its text', () => {
    const html = generateHTML(
      linkedDoc({ kind: 'external', href: 'https://example.com' }),
      noLinks(),
    )
    expect(html).not.toContain('<a')
    expect(html).toContain('brochure')
  })
})

describe('readLinkMarkAttrs', () => {
  it('defaults an unknown or absent kind to external', () => {
    expect(readLinkMarkAttrs({}).kind).toBe('external')
    expect(readLinkMarkAttrs({ kind: 'nope' }).kind).toBe('external')
  })

  it('drops a marker that carries no id', () => {
    const attrs = readLinkMarkAttrs({
      kind: 'document',
      document: { slugPath: 'a' },
      asset: 'nonsense',
    })
    expect(attrs.document).toBeNull()
    expect(attrs.asset).toBeNull()
  })

  it('normalises target and the download flag', () => {
    expect(readLinkMarkAttrs({ target: 'weird' }).target).toBe('_self')
    expect(readLinkMarkAttrs({ target: '_blank' }).target).toBe('_blank')
    expect(readLinkMarkAttrs({ download: 'true' }).download).toBe(true)
    expect(readLinkMarkAttrs({ download: false }).download).toBeNull()
  })
})
