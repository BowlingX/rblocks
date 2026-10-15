import type { AssetFieldValue } from '#fields/asset/types.js'
import type { LinkFieldValue } from '#fields/link/types.js'
import type {
  LinkMarkAttrs,
  LinkMarkValue,
  LinkTarget,
} from '#tiptap/extensions'
import type { DocumentHrefResolver } from '#tiptap/renderers'

import { assetDownloadUrl } from '#cms/assets/proxy-url.js'
import { documentHref } from '#fields/link/helpers.js'
import {
  composeHref,
  isAllowedHref,
  linkMarkAttrsFrom,
  resolveLinkHref,
} from '#tiptap/extensions'

/**
 * The form's own shape. Not `PropsOf`, which maps an asset field to its
 * resolved delivery data; a form holds the stored marker instead.
 */
export interface LinkFormValues {
  destination:
    | { kind: 'document'; documentRef: LinkFieldValue | null }
    | { kind: 'external'; url: string }
    | { kind: 'asset'; assetRef: AssetFieldValue | null; download?: boolean }
  options: { target: LinkTarget; query?: string; anchor?: string }
}

export const EMPTY_LINK_FORM_VALUES: LinkFormValues = {
  destination: { kind: 'external', url: '' },
  options: { target: '_self' },
}

/** `null` when a required reference is missing, which validation blocks first. */
export function toLinkAttrs(values: LinkFormValues): LinkMarkValue | null {
  const { target, query, anchor } = values.options
  const shared = { target, query: query ?? null, anchor: anchor ?? null }
  const destination = values.destination

  if (destination.kind === 'document') {
    const document = destination.documentRef
    return document ? { kind: 'document', document, ...shared } : null
  }
  if (destination.kind === 'asset') {
    const asset = destination.assetRef
    if (!asset) return null
    return {
      kind: 'asset',
      asset: { $asset: true, id: asset.id, kind: asset.kind },
      download: destination.download ?? false,
      ...shared,
    }
  }
  return { kind: 'external', href: destination.url, ...shared }
}

/**
 * An asset link opened by a field that no longer enables assets falls back to
 * the external branch, so the picker shows something the author can act on
 * rather than a destination it cannot render.
 */
export function fromLinkAttrs(
  attrs: LinkMarkAttrs,
  { assetsEnabled }: { assetsEnabled: boolean },
): LinkFormValues {
  const options = {
    target: attrs.target,
    ...(attrs.query ? { query: attrs.query } : {}),
    ...(attrs.anchor ? { anchor: attrs.anchor } : {}),
  }

  if (attrs.kind === 'document' && attrs.document) {
    return {
      destination: { kind: 'document', documentRef: attrs.document },
      options,
    }
  }
  if (attrs.kind === 'asset' && attrs.asset && assetsEnabled) {
    return {
      destination: {
        kind: 'asset',
        assetRef: attrs.asset,
        download: attrs.download === true,
      },
      options,
    }
  }
  return {
    destination: { kind: 'external', url: attrs.href ?? '' },
    options,
  }
}

export interface PreviewHrefOptions {
  proxyBase?: string | undefined
  /** The app's routing; core falls back to `/<slugPath>`. */
  resolveDocumentHref?: DocumentHrefResolver | undefined
}

/** Where the form's current value points, for the footer's open action. */
export function previewHref(
  values: LinkFormValues,
  { proxyBase, resolveDocumentHref }: PreviewHrefOptions = {},
) {
  const value = toLinkAttrs(values)
  if (!value || (value.kind === 'external' && !isAllowedHref(value.href))) {
    return null
  }
  const attrs = linkMarkAttrsFrom(value)
  const base = resolveLinkHref(attrs, {
    asset: (asset) => assetDownloadUrl(asset.id, proxyBase),
    document: resolveDocumentHref ?? documentHref,
  })
  return base ? composeHref(base, attrs.query, attrs.anchor) : null
}
