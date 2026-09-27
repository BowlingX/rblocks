import type { Editor } from '@tiptap/core'

import type {
  RichTextAssetsMeta,
  RichTextFieldMeta,
  RichTextToolbarItem,
  SingleBlockConfig,
} from '#schema'

import {
  offersImageEdit,
  richTextEditFeatures,
} from '#fields/controls/asset-edit-value.js'

import { hasBlockAssetKinds, resolveBlockAssetAccept } from './block-assets.js'

export interface CapabilitiesParams {
  singleBlock?: SingleBlockConfig | null
  features?: RichTextFieldMeta['features']
  assets?: RichTextAssetsMeta | null
}

export interface CapabilityProbe {
  hasMark: (name: string) => boolean
  hasNode: (name: string) => boolean
  hasExtension: (name: string) => boolean
}

export function probeEditor(editor: Editor | null): CapabilityProbe {
  if (!editor?.schema) {
    return {
      hasMark: () => true,
      hasNode: () => true,
      hasExtension: () => true,
    }
  }
  return {
    hasMark: (name) => Object.hasOwn(editor.schema.marks, name),
    hasNode: (name) => Object.hasOwn(editor.schema.nodes, name),
    hasExtension: (name) =>
      editor.extensionManager.extensions.some((ext) => ext.name === name),
  }
}

type Availability = (
  probe: CapabilityProbe,
  params: CapabilitiesParams,
) => boolean

const ITEM_AVAILABILITY: Readonly<Record<RichTextToolbarItem, Availability>> = {
  bold: (p) => p.hasMark('bold'),
  italic: (p) => p.hasMark('italic'),
  strike: (p) => p.hasMark('strike'),
  code: (p) => p.hasMark('code'),
  highlight: (p) => p.hasMark('highlight'),
  bulletList: (p) => p.hasNode('bulletList'),
  orderedList: (p) => p.hasNode('orderedList'),
  blockquote: (p) => p.hasNode('blockquote'),
  codeBlock: (p) => p.hasNode('codeBlock'),
  tags: (p) => p.hasNode('heading') || p.hasNode('paragraph'),
  alignLeft: (p) => p.hasExtension('textAlign'),
  alignCenter: (p) => p.hasExtension('textAlign'),
  alignRight: (p) => p.hasExtension('textAlign'),
  alignJustify: (p) => p.hasExtension('textAlign'),
  // `assets` decides which options the picker offers, not whether it exists.
  link: (p) => p.hasMark('link'),
  // Not `hasNode('asset')`: the extension is pushed unconditionally.
  editImage: (_p, { singleBlock, assets }) =>
    !singleBlock &&
    offersImageEdit(richTextEditFeatures(assets)) &&
    resolveBlockAssetAccept(assets).includes('image'),
  assetCaption: (_p, { singleBlock, assets }) =>
    !singleBlock && assets?.figure === true && hasBlockAssetKinds(assets),
  separator: () => true,
}

export function isItemAvailable(
  item: RichTextToolbarItem,
  probe: CapabilityProbe,
  params: CapabilitiesParams,
): boolean {
  return ITEM_AVAILABILITY[item](probe, params)
}
