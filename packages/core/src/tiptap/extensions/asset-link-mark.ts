import { Mark, mergeAttributes } from '@tiptap/core'

import type { AssetFieldValue } from '#fields/asset/types.js'

import { assetDownloadUrl } from '#cms/assets/proxy-url.js'

import { dataAttribute, toKind } from './asset-attrs.js'

export const ASSET_LINK_MARK_NAME = 'assetLink'

export interface AssetLinkMarkOptions {
  HTMLAttributes: Record<string, string>
  /** Base path/origin for the asset download href rendered in the editor. */
  proxyBase?: string
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    assetLink: {
      setAssetLink: (marker: AssetFieldValue) => ReturnType
      unsetAssetLink: () => ReturnType
    }
  }
}

export const AssetLinkMark = Mark.create<AssetLinkMarkOptions>({
  name: ASSET_LINK_MARK_NAME,
  inclusive: false,

  addOptions() {
    return { HTMLAttributes: {} }
  },

  addAttributes() {
    return {
      id: dataAttribute('id', 'data-asset-link-id'),
      kind: {
        ...dataAttribute('kind', 'data-asset-link-kind', toKind),
        default: 'other',
      },
    }
  },

  parseHTML() {
    // Outranks the StarterKit link mark's generic a[href] paste rule
    return [{ tag: 'a[data-asset-link-id]', priority: 100 }]
  },

  renderHTML({ HTMLAttributes, mark }) {
    const id = mark.attrs['id'] as string | null
    return [
      'a',
      mergeAttributes(
        this.options.HTMLAttributes,
        HTMLAttributes,
        id ? { href: assetDownloadUrl(id, this.options.proxyBase) } : {},
      ),
      0,
    ]
  },

  addCommands() {
    return {
      setAssetLink:
        (marker) =>
        ({ commands }) =>
          commands.setMark(this.name, { id: marker.id, kind: marker.kind }),
      unsetAssetLink:
        () =>
        ({ commands }) =>
          commands.unsetMark(this.name, { extendEmptyMarkRange: true }),
    }
  },
})
