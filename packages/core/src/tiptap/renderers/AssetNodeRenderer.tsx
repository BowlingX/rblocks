import type { Node } from '@tiptap/pm/model'

import type { AssetDeliveryRaw } from '#fields/asset/types.js'
import type { AssetNodeAttrs } from '#tiptap/extensions/asset-attrs.js'

import { outputSizeOf } from '#cms/assets/image-options.js'
import { thumbhashToDataUrl } from '#cms/assets/thumbhash-placeholder.js'
import {
  assetImageStyle,
  imageLoadingProps,
  readAssetNodeAttrs,
} from '#tiptap/extensions/asset-attrs.js'
import { assetNodeVariantKey } from '#tiptap/extensions/asset-node.js'

function placeholderElement(attrs: AssetNodeAttrs, className?: string) {
  const placeholder =
    attrs.kind === 'image' ? thumbhashToDataUrl(attrs.thumbhash) : undefined
  if (!placeholder) return null
  return (
    // oxlint-disable-next-line next/no-img-element
    <img
      className={className}
      src={placeholder}
      width={attrs.width ?? undefined}
      height={attrs.height ?? undefined}
      alt=""
    />
  )
}

function imageElement(
  raw: AssetDeliveryRaw,
  attrs: AssetNodeAttrs,
  className?: string,
) {
  const size = outputSizeOf(attrs.image, raw.width, raw.height)
  return (
    // oxlint-disable-next-line next/no-img-element
    <img
      className={className}
      src={raw.src ?? undefined}
      srcSet={raw.sources
        .map((source) => `${source.url} ${source.width}w`)
        .join(', ')}
      width={size.width ?? undefined}
      height={size.height ?? undefined}
      alt={attrs.alt ?? raw.altText ?? ''}
      {...imageLoadingProps(attrs.priority)}
      style={assetImageStyle(raw.thumbhash, attrs.image)}
    />
  )
}

function videoElement(
  raw: AssetDeliveryRaw,
  attrs: AssetNodeAttrs,
  className?: string,
) {
  return (
    <video
      className={className}
      src={raw.downloadUrl ?? undefined}
      aria-label={attrs.alt ?? raw.altText ?? 'Video'}
      controls
    >
      <track kind="captions" />
    </video>
  )
}

export function createAssetPlaceholderRenderer(className?: string) {
  return function AssetPlaceholderRenderer({ node }: { node: Node }) {
    return placeholderElement(readAssetNodeAttrs(node.attrs), className)
  }
}

export function createAssetDeliveryRenderer(
  byVariant: Map<string, AssetDeliveryRaw>,
  className?: string,
) {
  return function AssetDeliveryRenderer({ node }: { node: Node }) {
    const attrs = readAssetNodeAttrs(node.attrs)
    const raw = attrs.id ? byVariant.get(assetNodeVariantKey(attrs)) : undefined
    if (!raw) return placeholderElement(attrs, className)
    if (raw.kind === 'image' && raw.src) {
      return imageElement(raw, attrs, className)
    }
    if (raw.kind === 'video' && raw.downloadUrl) {
      return videoElement(raw, attrs, className)
    }
    return placeholderElement(attrs, className)
  }
}
