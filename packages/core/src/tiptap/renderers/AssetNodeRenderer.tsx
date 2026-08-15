import type { CSSProperties } from 'react'

import type { Node } from '@tiptap/pm/model'

import { cx } from 'cva'

import type { AssetDeliveryRaw } from '#fields/asset/types.js'
import type { AssetNodeAttrs } from '#tiptap/extensions/asset-attrs.js'

import { outputSizeOf } from '#cms/assets/image-options.js'
import { thumbhashToDataUrl } from '#cms/assets/thumbhash-placeholder.js'
import {
  imageLoadingProps,
  readAssetNodeAttrs,
} from '#tiptap/extensions/asset-attrs.js'
import { assetNodeVariantKey } from '#tiptap/extensions/asset-node.js'

import styles from '../extensions/asset-node.module.css'

function placeholderStyle(
  thumbhash?: string | null,
): CSSProperties | undefined {
  const placeholder = thumbhashToDataUrl(thumbhash)
  return placeholder ? { backgroundImage: `url(${placeholder})` } : undefined
}

/**
 * Host elements only: a node mapping's return value is serialised into the RSC
 * payload, and a component element carries its props along — including the
 * ProseMirror `Node`, a class instance that cannot cross that boundary.
 */
function placeholderElement(attrs: AssetNodeAttrs, className?: string) {
  const placeholder =
    attrs.kind === 'image' ? thumbhashToDataUrl(attrs.thumbhash) : undefined
  if (!placeholder) return null
  return (
    // oxlint-disable-next-line next/no-img-element
    <img
      className={cx(styles['image'], className)}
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
      className={cx(styles['image'], className)}
      src={raw.src ?? undefined}
      srcSet={raw.sources
        .map((source) => `${source.url} ${source.width}w`)
        .join(', ')}
      width={size.width ?? undefined}
      height={size.height ?? undefined}
      alt={attrs.alt ?? raw.altText ?? ''}
      {...imageLoadingProps(attrs.priority)}
      style={placeholderStyle(raw.thumbhash)}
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
      className={cx(styles['video'], className)}
      src={raw.downloadUrl ?? undefined}
      aria-label={attrs.alt ?? raw.altText ?? 'Video'}
      controls
    >
      <track kind="captions" />
    </video>
  )
}

/**
 * Resolver-free asset rendering: a thumbhash placeholder for images, nothing
 * for other kinds. Used by client-side previews and resolver-less static
 * rendering.
 */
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
