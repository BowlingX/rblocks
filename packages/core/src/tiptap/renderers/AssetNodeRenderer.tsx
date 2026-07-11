import type { Node } from '@tiptap/pm/model'

import type { AssetDeliveryRaw } from '#fields/asset/types.js'
import type { AssetNodeAttrs } from '#tiptap/extensions/asset-attrs.js'

import { thumbhashToDataUrl } from '#cms/assets/thumbhash-placeholder.js'

function attrsOf(node: Node): AssetNodeAttrs {
  return node.attrs as AssetNodeAttrs
}

/**
 * Resolver-free asset rendering: a thumbhash placeholder for images, nothing
 * for other kinds. Used by client-side previews and resolver-less static
 * rendering.
 */
export function createAssetPlaceholderRenderer(className?: string) {
  return function AssetPlaceholderRenderer({ node }: { node: Node }) {
    const attrs = attrsOf(node)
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
}

interface DeliveredProps {
  raw: AssetDeliveryRaw
  className?: string
}

function DeliveredImage({ raw, className }: DeliveredProps) {
  return (
    // oxlint-disable-next-line next/no-img-element
    <img
      className={className}
      src={raw.src ?? undefined}
      srcSet={raw.sources.map((s) => `${s.url} ${s.width}w`).join(', ')}
      width={raw.width ?? undefined}
      height={raw.height ?? undefined}
      alt={raw.altText ?? ''}
      loading="lazy"
    />
  )
}

function DeliveredVideo({ raw, className }: DeliveredProps) {
  return (
    <video
      className={className}
      src={raw.downloadUrl ?? undefined}
      aria-label={raw.altText ?? 'Video'}
      controls
    >
      <track kind="captions" />
    </video>
  )
}

export function createAssetDeliveryRenderer(
  byId: Map<string, AssetDeliveryRaw>,
  className?: string,
) {
  const Placeholder = createAssetPlaceholderRenderer(className)

  return function AssetDeliveryRenderer({ node }: { node: Node }) {
    const attrs = attrsOf(node)
    const raw = attrs.id ? byId.get(attrs.id) : undefined
    if (!raw) return <Placeholder node={node} />
    if (raw.kind === 'image' && raw.src) {
      return <DeliveredImage raw={raw} className={className} />
    }
    if (raw.kind === 'video' && raw.downloadUrl) {
      return <DeliveredVideo raw={raw} className={className} />
    }
    return <Placeholder node={node} />
  }
}
