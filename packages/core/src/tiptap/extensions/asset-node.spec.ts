import {
  generateHTML,
  generateJSON,
  getSchema,
  type JSONContent,
} from '@tiptap/core'
import { yXmlFragmentToProseMirrorRootNode } from '@tiptap/y-tiptap'
import { describe, expect, it } from 'vitest'
import * as Y from 'yjs'

import { assetMarker } from '#fields/asset/helpers.js'
import { DisposableEditor } from '#tiptap/__fixtures__/disposable-editor.js'
import { populateFragment } from '#yjs/proxy/conversion.js'
import { getPmSchema } from '#yjs/proxy/pm-schema.js'

import { ASSET_NODE_NAME, readAssetNodeAttrs } from './asset-attrs.js'
import { AssetNode, collectRichTextAssetMarkers } from './asset-node.js'
import { buildExtensions } from './extensions.js'

const UUID = 'a1b2c3d4-1234-4abc-8def-1234567890ab'

const assetJson = (id: string) => ({
  type: ASSET_NODE_NAME,
  attrs: { id, kind: 'image' },
})

const doc = (...content: JSONContent[]) => ({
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
      'alt',
      'caption',
      'priority',
      'image',
      'watermark',
      'watermarkPosition',
      'metadata',
    ])
  })

  it('insertAsset places the node after the selection and keeps the text', () => {
    using editor = new DisposableEditor({
      extensions: buildExtensions(),
      content: '<p>Hello world</p>',
    })
    editor.commands.setTextSelection({ from: 1, to: 6 })
    const inserted = editor
      .chain()
      .insertAsset(assetMarker(UUID, 'image'))
      .run()

    expect(inserted).toBe(true)
    expect(editor.getText()).toContain('Hello')
    expect(editor.getText()).toContain('world')
    const types = (editor.getJSON().content ?? []).map((n) => n.type)
    expect(types).toContain(ASSET_NODE_NAME)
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
    expect(asset?.attrs).toMatchObject({ id: UUID, kind: 'image' })
  })
})

describe('per-placement attributes', () => {
  const extensions = buildExtensions()
  const edited = {
    type: ASSET_NODE_NAME,
    attrs: {
      ...assetJson(UUID).attrs,
      alt: 'A goat on a roof',
      caption: false,
      priority: true,
      image: { rotate: 90 },
      watermark: false,
      metadata: { copyright: 'Someone else', rating: 3 },
    },
  }

  it('round-trips them through HTML', () => {
    const html = generateHTML(doc(edited), extensions)
    const back = generateJSON(html, extensions) as JSONContent
    expect(back.content?.[0]?.attrs).toMatchObject({
      alt: 'A goat on a roof',
      caption: false,
      priority: true,
      image: { rotate: 90 },
      watermark: false,
      metadata: { copyright: 'Someone else', rating: 3 },
    })
  })

  it('round-trips the figure markup of a `figure` field', () => {
    const figureExtensions = buildExtensions({
      assetNode: AssetNode.configure({
        assets: { figure: true },
        nodeClasses: { assetFigure: 'fig', assetCaption: 'cap' },
      }),
    })
    const html = generateHTML(doc(edited), figureExtensions)
    expect(html).toMatch(
      /^<figure class="fig"[^>]*><img><figcaption class="cap" hidden(="")?><\/figcaption><\/figure>$/u,
    )
    const back = generateJSON(html, figureExtensions) as JSONContent
    expect(back.content).toHaveLength(1)
    expect(back.content?.[0]?.attrs).toMatchObject({
      id: UUID,
      alt: edited.attrs.alt,
    })
  })

  it('emits none of them for a node that carries none', () => {
    const html = generateHTML(doc(assetJson(UUID)), extensions)
    expect(html).not.toContain('data-asset-alt')
    expect(html).not.toContain('data-asset-priority')
    expect(html).not.toContain('data-asset-image')
  })

  it('drops an unreadable image attribute pasted from outside', () => {
    for (const raw of ['not json', '{"crop":{"x":5}}', '{"nope":1}']) {
      const html = `<div data-asset-id="${UUID}" data-asset-kind="image" data-asset-image='${raw}'></div>`
      const back = generateJSON(html, extensions) as JSONContent
      expect(back.content?.[0]?.attrs?.['image']).toBeNull()
    }
  })

  it('normalises attributes that never went through parseHTML', () => {
    expect(
      readAssetNodeAttrs({
        id: UUID,
        kind: 'image',
        priority: 'yes',
        image: { crop: { x: 5, y: 0, width: 1, height: 1 } },
      }),
    ).toMatchObject({ priority: null, image: null })

    expect(
      readAssetNodeAttrs({
        id: UUID,
        kind: 'image',
        priority: true,
        image: { rotate: 90 },
      }),
    ).toMatchObject({ priority: true, image: { rotate: 90 } })

    // A video reads back without the keys even when they were written.
    expect(
      readAssetNodeAttrs({
        id: UUID,
        kind: 'video',
        priority: true,
        image: { rotate: 90 },
      }),
    ).toMatchObject({ priority: null, image: null })
  })

  it('carries an image object through a Yjs fragment', () => {
    const ydoc = new Y.Doc()
    const fragment = ydoc.getXmlFragment('body')
    populateFragment(fragment, doc(edited) as never)

    const json = yXmlFragmentToProseMirrorRootNode(
      fragment,
      getPmSchema(),
    ).toJSON() as JSONContent
    const asset = json.content?.find((n) => n.type === ASSET_NODE_NAME)
    expect(asset?.attrs).toMatchObject({
      alt: 'A goat on a roof',
      priority: true,
      image: { rotate: 90 },
    })
  })
})

const assetLinkMark = (id: string, kind: string) => ({
  type: 'link',
  attrs: { kind: 'asset', asset: { $asset: true, id, kind } },
})

describe('collectRichTextAssetMarkers', () => {
  it('keeps two placements of one asset when their edits differ', () => {
    const markers = collectRichTextAssetMarkers(
      doc(assetJson(UUID), {
        type: ASSET_NODE_NAME,
        attrs: { ...assetJson(UUID).attrs, image: { rotate: 90 } },
      }),
    )
    expect(markers).toHaveLength(2)
    expect(markers.map((marker) => marker.image)).toEqual([
      undefined,
      { rotate: 90 },
    ])
  })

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
      },
      {
        $asset: true,
        id: 'b2b2c3d4-1234-4abc-8def-1234567890ab',
        kind: 'video',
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

  it('collects asset link marks as bare markers', () => {
    const linkedId = 'd2b2c3d4-1234-4abc-8def-1234567890ab'
    const json = doc({
      type: 'paragraph',
      content: [
        {
          type: 'text',
          text: 'brochure',
          marks: [assetLinkMark(linkedId, 'other')],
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
      },
    ])
  })

  it('dedupes an asset link mark against an equal-id block node', () => {
    const json = doc(assetJson(UUID), {
      type: 'paragraph',
      content: [
        {
          type: 'text',
          text: 'same asset',
          marks: [assetLinkMark(UUID, 'image')],
        },
      ],
    })

    const markers = collectRichTextAssetMarkers(json)
    expect(markers).toHaveLength(1)
    expect(markers[0]).toMatchObject({ id: UUID, kind: 'image' })
  })
})
