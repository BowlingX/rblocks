import type { ReactNode } from 'react'

import type { Mark } from '@tiptap/pm/model'

import type { AssetDeliveryRaw } from '#fields/asset/types.js'
import type { DocumentHrefResolver } from '#tiptap/extensions'

export type { DocumentHrefResolver }

import { documentHref } from '#fields/link/helpers.js'
import {
  composeHref,
  linkRel,
  resolveLinkHref,
} from '#tiptap/extensions/link-mark-schema.js'
import {
  type LinkMarkAttrs,
  readLinkMarkAttrs,
} from '#tiptap/extensions/link-mark.js'

interface LinkMarkProps {
  mark: Mark
  children?: ReactNode
}

export interface LinkMarkRendererOptions {
  className?: string
  /** Without these an asset link stays a span, so proxy URLs never reach static output. */
  rows?: Map<string, AssetDeliveryRaw>
  /** Routing lives in the integration layer; core falls back to `/<slugPath>`. */
  resolveDocumentHref?: DocumentHrefResolver
}

function baseHref(
  attrs: LinkMarkAttrs,
  { rows, resolveDocumentHref }: LinkMarkRendererOptions,
) {
  return resolveLinkHref(attrs, {
    asset: (asset) => rows?.get(asset.id)?.downloadUrl ?? null,
    document: resolveDocumentHref ?? documentHref,
  })
}

export function createLinkMarkRenderer(options: LinkMarkRendererOptions = {}) {
  return function LinkMarkRenderer({ mark, children }: LinkMarkProps) {
    const attrs = readLinkMarkAttrs(mark.attrs)
    const base = baseHref(attrs, options)
    if (!base) return <span className={options.className}>{children}</span>
    return (
      <a
        className={options.className}
        href={composeHref(base, attrs.query, attrs.anchor)}
        target={attrs.target === '_blank' ? '_blank' : undefined}
        rel={linkRel(attrs.target)}
        download={attrs.kind === 'asset' && attrs.download ? '' : undefined}
      >
        {children}
      </a>
    )
  }
}
