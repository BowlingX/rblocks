import type { AssetFieldValue } from '#fields/asset/types.js'
import type { LinkFieldValue } from '#fields/link/types.js'
import type { LinkMarkValue, LinkTarget } from '#tiptap/extensions'
import type { DocumentHrefResolver } from '#tiptap/renderers'

import { assetDownloadUrl } from '#cms/assets/proxy-url.js'
import { documentHref } from '#fields/link/helpers.js'
import {
  composeHref,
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
export function fromLinkValue(
  value: LinkMarkValue | null,
  { assetsEnabled }: { assetsEnabled: boolean },
): LinkFormValues {
  if (!value) return EMPTY_LINK_FORM_VALUES
  const options = {
    target: value.target,
    ...(value.query ? { query: value.query } : {}),
    ...(value.anchor ? { anchor: value.anchor } : {}),
  }

  if (value.kind === 'document') {
    return {
      destination: { kind: 'document', documentRef: value.document },
      options,
    }
  }
  if (value.kind === 'asset' && assetsEnabled) {
    return {
      destination: {
        kind: 'asset',
        assetRef: value.asset,
        download: value.download === true,
      },
      options,
    }
  }
  return {
    destination: {
      kind: 'external',
      url: value.kind === 'external' ? value.href : '',
    },
    options,
  }
}

export interface PreviewHrefOptions {
  proxyBase?: string | undefined
  /** Changes with a linked asset, so its download never comes from a cache of an earlier file. */
  assetVersion?: string | undefined
  /** The app's routing; core falls back to `/<slugPath>`. */
  resolveDocumentHref?: DocumentHrefResolver | undefined
}

/** Where the form's current value points, for the footer's open action. */
export function previewHref(
  values: LinkFormValues,
  { proxyBase, assetVersion, resolveDocumentHref }: PreviewHrefOptions = {},
) {
  const value = toLinkAttrs(values)
  if (!value) return null
  const attrs = linkMarkAttrsFrom(value)
  const base = resolveLinkHref(attrs, {
    asset: (asset) => assetDownloadUrl(asset.id, proxyBase, assetVersion),
    document: resolveDocumentHref ?? documentHref,
  })
  return base ? composeHref(base, attrs.query, attrs.anchor) : null
}
