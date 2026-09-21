import {
  Node as TiptapNode,
  mergeAttributes,
  type JSONContent,
} from '@tiptap/core'

import type { AssetFieldValue } from '#fields/asset/types.js'
import type { RichTextAssetsMeta, RichTextNodeClasses } from '#schema'

import { toAnchor } from '#cms/assets/anchor.js'
import { assetMarker, markerVariantKey } from '#fields/asset/helpers.js'

import {
  ASSET_NODE_NAME,
  type AssetNodeAttrs,
  dataAttribute,
  jsonAttribute,
  readAssetNodeAttrs,
  toFlag,
  toSwitch,
  toImageOptions,
  toKind,
  toOverrides,
  toText,
} from './asset-attrs.js'
import { LINK_MARK_NAME, readLinkMarkAttrs } from './link-mark.js'

export interface AssetNodeOptions {
  assets: RichTextAssetsMeta | null
  nodeClasses: RichTextNodeClasses | null
  HTMLAttributes: Record<string, string>
}

const classAttribute = (className: string | undefined) =>
  className ? { class: className } : {}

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
    return { assets: null, nodeClasses: null, HTMLAttributes: {} }
  },

  addAttributes() {
    return {
      id: dataAttribute('id', 'data-asset-id'),
      kind: {
        ...dataAttribute('kind', 'data-asset-kind', toKind),
        default: 'other',
      },
      alt: dataAttribute('alt', 'data-asset-alt'),
      caption: dataAttribute('caption', 'data-asset-caption'),
      priority: dataAttribute('priority', 'data-asset-priority', toFlag),
      image: jsonAttribute('image', 'data-asset-image', toImageOptions),
      watermark: dataAttribute('watermark', 'data-asset-watermark', toSwitch),
      watermarkPosition: dataAttribute(
        'watermarkPosition',
        'data-asset-watermark-position',
        toAnchor,
      ),
      metadata: jsonAttribute('metadata', 'data-asset-metadata', toOverrides),
    }
  },

  parseHTML() {
    return [{ tag: 'div[data-asset-id]' }, { tag: 'figure[data-asset-id]' }]
  },

  renderHTML({ node, HTMLAttributes }) {
    const { assets, nodeClasses, HTMLAttributes: media } = this.options
    if (!assets?.figure) return ['div', mergeAttributes(media, HTMLAttributes)]
    const caption = toText(node.attrs['caption']) ?? ''
    return [
      'figure',
      mergeAttributes(classAttribute(nodeClasses?.assetFigure), HTMLAttributes),
      ['img', media],
      [
        'figcaption',
        {
          ...classAttribute(nodeClasses?.assetCaption),
          ...(caption ? {} : { hidden: '' }),
        },
        caption,
      ],
    ]
  },

  addCommands() {
    return {
      insertAsset:
        (marker) =>
        ({ state, commands }) =>
          commands.insertContentAt(state.selection.to, {
            type: this.name,
            attrs: { id: marker.id, kind: marker.kind },
          }),
    }
  },
})

type JSONMark = NonNullable<JSONContent['marks']>[number]

function markerFromLinkMark(mark: JSONMark): AssetFieldValue | null {
  if (mark.type !== LINK_MARK_NAME || mark.attrs?.['kind'] !== 'asset') {
    return null
  }
  return readLinkMarkAttrs(mark.attrs).asset
}

/** The node as the placement marker the shared projection reads. */
export function markerFromAssetNodeAttrs(attrs: AssetNodeAttrs) {
  if (!attrs.id) return null
  const marker = assetMarker(attrs.id, attrs.kind)
  if (attrs.alt) marker.alt = attrs.alt
  if (attrs.caption !== null) marker.caption = attrs.caption
  if (attrs.priority) marker.priority = true
  if (attrs.image) marker.image = attrs.image
  if (attrs.watermark !== null) marker.watermark = attrs.watermark
  if (attrs.watermarkPosition) {
    marker.watermarkPosition = attrs.watermarkPosition
  }
  if (attrs.metadata) marker.metadata = attrs.metadata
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
