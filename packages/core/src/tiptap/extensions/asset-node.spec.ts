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

import { ASSET_NODE_NAME, collectRichTextAssetMarkers } from './asset-node.js'
import { buildExtensions } from './extensions.js'

const UUID = 'a1b2c3d4-1234-4abc-8def-1234567890ab'

const assetJson = (id: string): JSONContent => ({
  type: ASSET_NODE_NAME,
  attrs: { id, kind: 'image', width: 800, height: 500, thumbhash: 'h' },
})

const doc = (...content: JSONContent[]): JSONContent => ({
  type: 'doc',
  content,
})

describe('AssetNode', () => {
  it('is part of the unconditional base schema used for serialization', () => {
    const schema = getSchema(buildExtensions())
    const node = schema.nodes[ASSET_NODE_NAME]
    expect(node).toBeDefined()
    expect(Object.keys(node!.spec.attrs ?? {})).toEqual([
      'id',
      'kind',
      'width',
      'height',
      'thumbhash',
    ])
  })

  it('insertAsset places the node after the selection and keeps the text', () => {
    const editor = new Editor({
      extensions: buildExtensions(),
      content: '<p>Hello world</p>',
    })
    editor.commands.setTextSelection({ from: 1, to: 6 })
    const inserted = editor
      .chain()
      .insertAsset(assetMarker(UUID, 'image', { width: 800, height: 500 }))
      .run()

    expect(inserted).toBe(true)
    expect(editor.getText()).toContain('Hello')
    expect(editor.getText()).toContain('world')
    const types = (editor.getJSON().content ?? []).map((n) => n.type)
    expect(types).toContain(ASSET_NODE_NAME)
    editor.destroy()
  })

  it('round-trips attributes through HTML (clipboard contract)', () => {
    const extensions = buildExtensions()
    const html = generateHTML(doc(assetJson(UUID)), extensions)
    expect(html).toContain(`data-asset-id="${UUID}"`)

    const parsed = generateJSON(html, extensions)
    expect(parsed['content']?.[0]).toMatchObject({
      type: ASSET_NODE_NAME,
      attrs: {
        id: UUID,
        kind: 'image',
        width: 800,
        height: 500,
        thumbhash: 'h',
      },
    })
  })

  it('survives the Yjs fragment round-trip used by static serialization', () => {
    const ydoc = new Y.Doc()
    const fragment = ydoc.getXmlFragment('t')
    populateFragment(
      fragment,
      doc(
        { type: 'paragraph', content: [{ type: 'text', text: 'Hi' }] },
        assetJson(UUID),
      ),
    )

    const json = yXmlFragmentToProseMirrorRootNode(
      fragment,
      getPmSchema(),
    ).toJSON() as JSONContent

    const asset = json.content?.find((n) => n.type === ASSET_NODE_NAME)
    expect(asset?.attrs).toMatchObject({ id: UUID, kind: 'image', width: 800 })
  })
})

describe('collectRichTextAssetMarkers', () => {
  it('collects nested markers, dedupes by id and skips id-less nodes', () => {
    const json = doc(
      { type: 'paragraph', content: [{ type: 'text', text: 'x' }] },
      assetJson(UUID),
      {
        type: 'blockquote',
        content: [
          assetJson(UUID),
          {
            type: ASSET_NODE_NAME,
            attrs: {
              id: 'b2b2c3d4-1234-4abc-8def-1234567890ab',
              kind: 'video',
            },
          },
          { type: ASSET_NODE_NAME, attrs: { kind: 'image' } },
        ],
      },
    )

    const markers = collectRichTextAssetMarkers(json)
    expect(markers).toEqual([
      {
        $asset: true,
        id: UUID,
        kind: 'image',
        width: 800,
        height: 500,
        thumbhash: 'h',
      },
      {
        $asset: true,
        id: 'b2b2c3d4-1234-4abc-8def-1234567890ab',
        kind: 'video',
        width: null,
        height: null,
        thumbhash: null,
      },
    ])
  })

  it('returns an empty list for asset-free content', () => {
    expect(
      collectRichTextAssetMarkers(
        doc({ type: 'paragraph', content: [{ type: 'text', text: 'x' }] }),
      ),
    ).toEqual([])
  })

  it('collects assetLink marks as dimension-less markers', () => {
    const linkedId = 'd2b2c3d4-1234-4abc-8def-1234567890ab'
    const json = doc({
      type: 'paragraph',
      content: [
        {
          type: 'text',
          text: 'brochure',
          marks: [
            { type: 'assetLink', attrs: { id: linkedId, kind: 'other' } },
          ],
        },
        {
          type: 'text',
          text: 'bold only',
          marks: [{ type: 'bold' }],
        },
      ],
    })

    expect(collectRichTextAssetMarkers(json)).toEqual([
      {
        $asset: true,
        id: linkedId,
        kind: 'other',
        width: null,
        height: null,
        thumbhash: null,
      },
    ])
  })

  it('dedupes an assetLink mark against an equal-id block node', () => {
    const json = doc(assetJson(UUID), {
      type: 'paragraph',
      content: [
        {
          type: 'text',
          text: 'same asset',
          marks: [{ type: 'assetLink', attrs: { id: UUID, kind: 'image' } }],
        },
      ],
    })

    const markers = collectRichTextAssetMarkers(json)
    expect(markers).toHaveLength(1)
    expect(markers[0]).toMatchObject({ id: UUID, width: 800 })
  })
})
