import { type Editor, getMarkRange, mergeAttributes } from '@tiptap/core'
import { Link, type LinkOptions } from '@tiptap/extension-link'
import { Plugin, TextSelection } from '@tiptap/pm/state'

import type { AssetFieldValue } from '#fields/asset/types.js'
import type { LinkFieldValue } from '#fields/link/types.js'

import { assetDownloadUrl } from '#cms/assets/proxy-url.js'
import { assetMarker, isAssetValue } from '#fields/asset/helpers.js'
import { documentHref, isLinkValue, linkMarker } from '#fields/link/helpers.js'

import type {
  DocumentHrefResolver,
  LinkKind,
  LinkMarkValue,
  LinkTarget,
} from './link-mark-schema.js'

import {
  dataAttribute,
  jsonAttribute,
  toFlag,
  toKind,
  toText,
} from './asset-attrs.js'
import {
  composeHref,
  externalHrefSchema,
  isAllowedHref,
  linkRel,
  resolveLinkHref,
} from './link-mark-schema.js'

export const LINK_MARK_NAME = 'link'

/** Meta a link click sets, so a mounted picker can open on it. */
export const LINK_EDIT_META = 'blocks:editLink'

export interface LinkMarkAttrs {
  kind: LinkKind
  document: LinkFieldValue | null
  asset: AssetFieldValue | null
  href: string | null
  target: LinkTarget
  query: string | null
  anchor: string | null
  download: true | null
}

export interface LinkMarkOptions extends LinkOptions {
  /** Base path/origin for the asset download href rendered in the editor. */
  proxyBase?: string
  /** The app's routing, so the editor shows the same address the site serves. */
  resolveDocumentHref?: DocumentHrefResolver
  /**
   * False for a field without the `link` feature: links it already stores
   * render as their text, and autolink, paste and drop add none.
   */
  enabled: boolean
}

/** Explicit, not spread: switching kind must clear the attrs the old kind owned. */
export function linkMarkAttrsFrom(value: LinkMarkValue): LinkMarkAttrs {
  return {
    kind: value.kind,
    document: value.kind === 'document' ? value.document : null,
    asset: value.kind === 'asset' ? value.asset : null,
    href: value.kind === 'external' ? value.href : null,
    download: value.kind === 'asset' && value.download === true ? true : null,
    target: value.target,
    query: value.query?.trim() || null,
    anchor: value.anchor?.trim() || null,
  }
}

/** The inverse of {@link linkMarkAttrsFrom}; null when the attrs lack the destination their kind needs. */
export function linkMarkValueOf(attrs: LinkMarkAttrs): LinkMarkValue | null {
  const shared = {
    target: attrs.target,
    query: attrs.query,
    anchor: attrs.anchor,
  }
  if (attrs.kind === 'document') {
    return (
      attrs.document && {
        kind: 'document',
        document: attrs.document,
        ...shared,
      }
    )
  }
  if (attrs.kind === 'asset') {
    const { asset } = attrs
    if (!asset) return null
    const ref = { $asset: true as const, id: asset.id, kind: asset.kind }
    return { kind: 'asset', asset: ref, download: attrs.download, ...shared }
  }
  return attrs.href === null
    ? null
    : { kind: 'external', href: attrs.href, ...shared }
}

function toLinkValue(value: unknown): LinkFieldValue | null {
  return isLinkValue(value) ? linkMarker(value.id, value.slugPath) : null
}

function toAssetValue(value: unknown): AssetFieldValue | null {
  return isAssetValue(value) ? assetMarker(value.id, toKind(value.kind)) : null
}

function toLinkKind(value: unknown): LinkKind {
  return value === 'document' || value === 'asset' ? value : 'external'
}

function toTarget(value: unknown): LinkTarget {
  return value === '_blank' ? '_blank' : '_self'
}

/** `Node.fromJSON` and Yjs bypass `parseHTML`, so nothing else normalises. */
export function readLinkMarkAttrs(raw: Record<string, unknown>): LinkMarkAttrs {
  return {
    kind: toLinkKind(raw['kind']),
    document: toLinkValue(raw['document']),
    asset: toAssetValue(raw['asset']),
    href: toText(raw['href']),
    target: toTarget(raw['target']),
    query: toText(raw['query']),
    anchor: toText(raw['anchor']),
    download: toFlag(raw['download']),
  }
}

function editorHref(attrs: LinkMarkAttrs, options: LinkMarkOptions) {
  return resolveLinkHref(attrs, {
    asset: (asset) => assetDownloadUrl(asset.id, options.proxyBase),
    document: options.resolveDocumentHref ?? documentHref,
  })
}

/** Extends Tiptap's `Link`, whose autolink and paste write the `href` that `kind: 'external'` means. */
export const LinkMark = Link.extend<LinkMarkOptions>({
  name: LINK_MARK_NAME,
  inclusive: false,

  addOptions(): LinkMarkOptions {
    return {
      ...(this.parent?.() as LinkOptions),
      // A click edits the link here; following it belongs to the preview.
      openOnClick: false,
      // One predicate with the stored-value schema, so autolink and paste
      // cannot produce a mark that schema rejects.
      isAllowedUri: (uri: string) => isAllowedHref(uri),
      enabled: true,
    }
  },

  addAttributes() {
    return {
      kind: {
        ...dataAttribute('kind', 'data-link', toLinkKind),
        default: 'external' as LinkKind,
      },
      document: jsonAttribute('document', 'data-link-document', toLinkValue),
      asset: jsonAttribute('asset', 'data-link-asset', toAssetValue),
      href: {
        default: null,
        parseHTML: (element) =>
          externalHrefSchema.safeParse(element.getAttribute('href')).data ??
          null,
      },
      target: {
        default: '_self' as LinkTarget,
        parseHTML: (element) => toTarget(element.getAttribute('target')),
        renderHTML: (attributes) =>
          attributes['target'] === '_blank'
            ? { target: '_blank', rel: linkRel('_blank') }
            : {},
      },
      query: dataAttribute('query', 'data-link-query'),
      anchor: dataAttribute('anchor', 'data-link-anchor'),
      download: {
        default: null,
        parseHTML: (element) => element.hasAttribute('download') || null,
        renderHTML: (attributes) =>
          attributes['download'] === true ? { download: '' } : {},
      },
    }
  },

  parseHTML() {
    if (!this.options.enabled) return []
    // Outranks the inherited `a[href]` rule, which drops any href its protocol
    // list rejects; including every document and asset link.
    return [{ tag: 'a[data-link]', priority: 100 }, ...(this.parent?.() ?? [])]
  },

  renderHTML({ HTMLAttributes, mark }) {
    if (!this.options.enabled) return ['span', 0]
    const attrs = readLinkMarkAttrs(mark.attrs)
    const base = editorHref(attrs, this.options)
    return [
      'a',
      mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, {
        href: base ? composeHref(base, attrs.query, attrs.anchor) : '',
      }),
      0,
    ]
  },

  addPasteRules() {
    return this.options.enabled ? (this.parent?.() ?? []) : []
  },

  addProseMirrorPlugins() {
    if (!this.options.enabled) return []
    // Ungated, autolink's `appendTransaction` rescans on every remote Yjs
    // update and lets read-only fields write link marks.
    const { editor } = this
    const gated = (this.parent?.() ?? []).map((plugin) => {
      const { appendTransaction } = plugin.spec
      if (!appendTransaction) return plugin
      return new Plugin({
        ...plugin.spec,
        appendTransaction: (...args) =>
          editor.isEditable ? appendTransaction(...args) : undefined,
      })
    })

    const type = this.type
    return [
      ...gated,
      new Plugin({
        props: {
          handleDOMEvents: {
            // Owned by the mark: a field that hides the link button must still
            // stop a click navigating away. `handleClick` never sees it.
            click(view, event) {
              if (!view.editable) return false
              const target = event.target as HTMLElement | null
              const anchor = target?.closest?.('a[data-link]')
              if (!anchor || !view.dom.contains(anchor)) return false

              const pos = view.posAtDOM(anchor, 0)
              const range = getMarkRange(view.state.doc.resolve(pos), type)
              if (!range) return false

              event.preventDefault()
              view.dispatch(
                view.state.tr
                  .setSelection(
                    TextSelection.create(view.state.doc, range.from, range.to),
                  )
                  .setMeta(LINK_EDIT_META, true),
              )
              return true
            },
          },
        },
      }),
    ]
  },
})

/** A helper, not a command: `Link` declares `setLink` href-only and augmentation cannot widen it. */
export function setLinkMark(editor: Editor, value: LinkMarkValue) {
  return (
    editor
      .chain()
      .focus()
      // Rewrites the whole link when editing one; a no-op when creating.
      .extendMarkRange(LINK_MARK_NAME)
      .setMark(LINK_MARK_NAME, linkMarkAttrsFrom(value))
      .setMeta('preventAutolink', true)
      .run()
  )
}
