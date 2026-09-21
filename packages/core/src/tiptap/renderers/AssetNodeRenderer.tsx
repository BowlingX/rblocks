import type { Node } from '@tiptap/pm/model'

import type { AssetDeliveryRaw } from '#fields/asset/types.js'
import type { RichTextAssetsMeta, RichTextNodeClasses } from '#schema'
import type { AssetNodeAttrs } from '#tiptap/extensions/asset-attrs.js'

import { thumbhashToDataUrl } from '#cms/assets/thumbhash-placeholder.js'
import { projectAsset } from '#fields/asset/select.js'
import { readAssetNodeAttrs } from '#tiptap/extensions/asset-attrs.js'
import {
  assetNodeVariantKey,
  markerFromAssetNodeAttrs,
} from '#tiptap/extensions/asset-node.js'

import { AssetFigure, AssetMedia } from './AssetFigure.js'

type Classes = RichTextNodeClasses | null | undefined
type Placement =
  | Pick<RichTextAssetsMeta, 'map' | 'figure' | 'overrides'>
  | null
  | undefined

function isDeliverable(raw: AssetDeliveryRaw) {
  return raw.kind === 'image'
    ? !!raw.src
    : raw.kind === 'video' && !!raw.downloadUrl
}

function placeholderElement(
  raw: AssetDeliveryRaw | undefined,
  className?: string,
) {
  const placeholder =
    raw?.kind === 'image' ? thumbhashToDataUrl(raw.thumbhash) : undefined
  if (!placeholder) return null
  return (
    // oxlint-disable-next-line next/no-img-element
    <img
      className={className}
      src={placeholder}
      width={raw?.width ?? undefined}
      height={raw?.height ?? undefined}
      alt=""
    />
  )
}

function deliveryOf(
  attrs: AssetNodeAttrs,
  raw: AssetDeliveryRaw | undefined,
  placement: Placement,
) {
  if (!raw || !isDeliverable(raw)) return null
  return projectAsset(raw, markerFromAssetNodeAttrs(attrs), placement ?? {})
}

function renderAsset(
  attrs: AssetNodeAttrs,
  raw: AssetDeliveryRaw | undefined,
  classes: Classes,
  placement: Placement,
) {
  const delivery = deliveryOf(attrs, raw, placement)
  // Plain calls: a component element returned from a richtext handler crashes React's dev Flight inside `'use cache'`.
  const media = delivery
    ? AssetMedia({ delivery, className: classes?.asset })
    : placeholderElement(raw, classes?.asset)
  if (!media || !placement?.figure) return media
  return AssetFigure({
    classes,
    caption: delivery?.caption ?? null,
    children: media,
  })
}

export function createAssetDeliveryRenderer(
  byVariant: Map<string, AssetDeliveryRaw>,
  classes?: Classes,
  placement?: Placement,
) {
  return function AssetDeliveryRenderer({ node }: { node: Node }) {
    const attrs = readAssetNodeAttrs(node.attrs)
    const raw = attrs.id ? byVariant.get(assetNodeVariantKey(attrs)) : undefined
    return renderAsset(attrs, raw, classes, placement)
  }
}
