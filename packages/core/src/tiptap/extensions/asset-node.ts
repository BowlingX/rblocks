import {
  Node as TiptapNode,
  mergeAttributes,
  type JSONContent,
} from '@tiptap/core'

import type { AssetFieldValue } from '#fields/asset/types.js'
import type { RichTextAssetsMeta } from '#schema'

import { assetMarker } from '#fields/asset/helpers.js'

import { dataAttribute, toDimension, toKind } from './asset-attrs.js'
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

function markerFromAssetNode(node: JSONContent): AssetFieldValue | null {
  const attrs = node.attrs ?? {}
  const id = attrs['id']
  if (typeof id !== 'string') return null
  return assetMarker(id, toKind(attrs['kind']), {
    width: toDimension(attrs['width']),
    height: toDimension(attrs['height']),
    thumbhash:
      typeof attrs['thumbhash'] === 'string' ? attrs['thumbhash'] : null,
  })
}

export function collectRichTextAssetMarkers(
  json: JSONContent,
): AssetFieldValue[] {
  const byId = new Map<string, AssetFieldValue>()
  const add = (marker: AssetFieldValue | null) => {
    if (marker && !byId.has(marker.id)) byId.set(marker.id, marker)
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
  return [...byId.values()]
}
