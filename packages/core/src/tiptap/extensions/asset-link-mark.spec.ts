import {
  Editor,
  generateHTML,
  generateJSON,
  getSchema,
  type JSONContent,
} from '@tiptap/core'
import { yXmlFragmentToProseMirrorRootNode } from '@tiptap/y-tiptap'
import { describe, expect, it } from 'vitest'
import * as Y from 'yjs'

import { assetMarker } from '#fields/asset/helpers.js'
import { populateFragment } from '#yjs/proxy/conversion.js'
import { getPmSchema } from '#yjs/proxy/pm-schema.js'

import { ASSET_LINK_MARK_NAME } from './asset-link-mark.js'
import { buildExtensions } from './extensions.js'

const UUID = 'c1b2c3d4-1234-4abc-8def-1234567890ab'

const linkedDoc = (id: string): JSONContent => ({
  type: 'doc',
  content: [
    {
      type: 'paragraph',
      content: [
        { type: 'text', text: 'Get the ' },
        {
          type: 'text',
          text: 'brochure',
          marks: [{ type: ASSET_LINK_MARK_NAME, attrs: { id, kind: 'other' } }],
        },
      ],
    },
  ],
})

describe('AssetLinkMark', () => {
  it('is part of the unconditional base schema used for serialization', () => {
    const schema = getSchema(buildExtensions())
    const mark = schema.marks[ASSET_LINK_MARK_NAME]
    expect(mark).toBeDefined()
    expect(Object.keys(mark!.spec.attrs ?? {})).toEqual(['id', 'kind'])
    expect(mark!.spec.inclusive).toBe(false)
  })

  it('setAssetLink applies the mark with marker attrs to the selection', () => {
    const editor = new Editor({
      extensions: buildExtensions(),
      content: '<p>Hello world</p>',
    })
    editor.commands.setTextSelection({ from: 1, to: 6 })
    const applied = editor
      .chain()
      .setAssetLink(assetMarker(UUID, 'other'))
      .run()

    expect(applied).toBe(true)
    const paragraph = editor.getJSON().content?.[0]
    expect(paragraph?.content?.[0]).toMatchObject({
      text: 'Hello',
      marks: [
        { type: ASSET_LINK_MARK_NAME, attrs: { id: UUID, kind: 'other' } },
      ],
    })
    expect(paragraph?.content?.[1]?.marks).toBeUndefined()
    editor.destroy()
  })

  it('cannot apply inside code contexts', () => {
    const inlineCode = new Editor({
      extensions: buildExtensions(),
      content: '<p><code>hello world</code></p>',
    })
    inlineCode.commands.setTextSelection({ from: 1, to: 6 })
    expect(inlineCode.can().setAssetLink(assetMarker(UUID, 'other'))).toBe(
      false,
    )
    inlineCode.destroy()

    const codeBlock = new Editor({
      extensions: buildExtensions(),
      content: '<pre><code>hello world</code></pre>',
    })
    codeBlock.commands.setTextSelection({ from: 1, to: 6 })
    expect(codeBlock.can().setAssetLink(assetMarker(UUID, 'other'))).toBe(false)
    codeBlock.destroy()
  })

  it('unsetAssetLink removes the whole mark from a caret inside it', () => {
    const editor = new Editor({
      extensions: buildExtensions(),
      content: linkedDoc(UUID),
    })
    editor.commands.setTextSelection(12)
    const removed = editor.chain().unsetAssetLink().run()

    expect(removed).toBe(true)
    const texts = editor.getJSON().content?.[0]?.content ?? []
    expect(texts.some((t) => t.marks?.length)).toBe(false)
    editor.destroy()
  })

  it('round-trips attributes through HTML (clipboard contract)', () => {
    const extensions = buildExtensions()
    const html = generateHTML(linkedDoc(UUID), extensions)
    expect(html).toContain(`data-asset-link-id="${UUID}"`)
    expect(html).toContain('data-asset-link-kind="other"')

    const parsed = generateJSON(html, extensions)
    const texts = (parsed['content']?.[0]?.content ?? []) as JSONContent[]
    const linked = texts.find((t) => t.marks?.length)
    expect(linked?.marks?.[0]).toMatchObject({
      type: ASSET_LINK_MARK_NAME,
      attrs: { id: UUID, kind: 'other' },
    })
  })

  it('survives the Yjs fragment round-trip used by static serialization', () => {
    const ydoc = new Y.Doc()
    const fragment = ydoc.getXmlFragment('t')
    populateFragment(fragment, linkedDoc(UUID))

    const json = yXmlFragmentToProseMirrorRootNode(
      fragment,
      getPmSchema(),
    ).toJSON() as JSONContent

    const texts = json.content?.[0]?.content ?? []
    const linked = texts.find((t) => t.marks?.length)
    expect(linked?.marks?.[0]).toMatchObject({
      type: ASSET_LINK_MARK_NAME,
      attrs: { id: UUID, kind: 'other' },
    })
  })
})
