import {
  Node as TiptapNode,
  mergeAttributes,
  type JSONContent,
} from '@tiptap/core'

import type { AssetFieldValue } from '#fields/asset/types.js'
import type { RichTextAssetsMeta } from '#schema'

import { assetMarker, markerVariantKey } from '#fields/asset/helpers.js'

import {
  type AssetNodeAttrs,
  dataAttribute,
  jsonAttribute,
  readAssetNodeAttrs,
  toDimension,
  toFlag,
  toImageOptions,
  toKind,
} from './asset-attrs.js'
import { ASSET_LINK_MARK_NAME } from './asset-link-mark.js'

export const ASSET_NODE_NAME = 'asset'

export interface AssetNodeOptions {
  assets: RichTextAssetsMeta | null
  HTMLAttributes: Record<string, string>
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    asset: {
      insertAsset: (marker: AssetFieldValue) => ReturnType
    }
  }
}

export const AssetNode = TiptapNode.create<AssetNodeOptions>({
  name: ASSET_NODE_NAME,
  group: 'block',
  atom: true,
  draggable: true,
  selectable: true,

  addOptions() {
    return { assets: null, HTMLAttributes: {} }
  },

  addAttributes() {
    return {
      id: dataAttribute('id', 'data-asset-id'),
      kind: {
        ...dataAttribute('kind', 'data-asset-kind', toKind),
        default: 'other',
      },
      width: dataAttribute('width', 'data-asset-width', toDimension),
      height: dataAttribute('height', 'data-asset-height', toDimension),
      thumbhash: dataAttribute('thumbhash', 'data-asset-thumbhash'),
      alt: dataAttribute('alt', 'data-asset-alt'),
      priority: dataAttribute('priority', 'data-asset-priority', toFlag),
      image: jsonAttribute('image', 'data-asset-image', toImageOptions),
    }
  },

  parseHTML() {
    return [{ tag: 'div[data-asset-id]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(this.options.HTMLAttributes, HTMLAttributes)]
  },

  addCommands() {
    return {
      insertAsset:
        (marker) =>
        ({ state, commands }) =>
          commands.insertContentAt(state.selection.to, {
            type: this.name,
            attrs: {
              id: marker.id,
              kind: marker.kind,
              width: marker.width ?? null,
              height: marker.height ?? null,
              thumbhash: marker.thumbhash ?? null,
            },
          }),
    }
  },
})

type JSONMark = NonNullable<JSONContent['marks']>[number]

function markerFromLinkMark(mark: JSONMark): AssetFieldValue | null {
  if (mark.type !== ASSET_LINK_MARK_NAME) return null
  const id = mark.attrs?.['id']
  if (typeof id !== 'string') return null
  return assetMarker(id, toKind(mark.attrs?.['kind']))
}

/** Only `image` is carried: the renderer reads the rest off the node itself. */
function markerFromAssetNodeAttrs(attrs: AssetNodeAttrs) {
  if (!attrs.id) return null
  const marker = assetMarker(attrs.id, attrs.kind, attrs)
  if (attrs.image) marker.image = attrs.image
  return marker
}

/** The delivery row key, built from the same marker the request was. */
export function assetNodeVariantKey(attrs: AssetNodeAttrs) {
  const marker = markerFromAssetNodeAttrs(attrs)
  return marker ? markerVariantKey(marker) : ''
}

function markerFromAssetNode(node: JSONContent) {
  return markerFromAssetNodeAttrs(readAssetNodeAttrs(node.attrs ?? {}))
}

export function collectRichTextAssetMarkers(json: JSONContent) {
  // By variant, not id: one asset placed twice at different crops is two rows.
  const byVariant = new Map<string, AssetFieldValue>()
  const add = (marker: AssetFieldValue | null) => {
    if (!marker) return
    const key = markerVariantKey(marker)
    if (!byVariant.has(key)) byVariant.set(key, marker)
  }

  const walk = (node: JSONContent) => {
    for (const mark of node.marks ?? []) add(markerFromLinkMark(mark))
    if (node.type === ASSET_NODE_NAME) {
      add(markerFromAssetNode(node))
      return
    }
    for (const child of node.content ?? []) walk(child)
  }

  walk(json)
  return [...byVariant.values()]
}
