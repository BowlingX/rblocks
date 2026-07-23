import {
  Node as TiptapNode,
  type AnyExtension,
  type Extensions,
} from '@tiptap/core'
import { Highlight } from '@tiptap/extension-highlight'
import { Image } from '@tiptap/extension-image'
import { TextAlign } from '@tiptap/extension-text-align'
import { StarterKit } from '@tiptap/starter-kit'

import type {
  RichTextFieldMeta,
  RichTextNodeClasses,
  RichTextToolbarItem,
  SingleBlockConfig,
} from '#schema'

import { AssetLinkMark } from './asset-link-mark.js'
import { AssetNode } from './asset-node.js'

/**
 * Creates an inline span node for inline-only richtext fields.
 * Renders as a <span> and only allows (optional) inline content (text with marks).
 */
function createInlineSpanNode(className?: string) {
  return TiptapNode.create({
    name: 'inlineSpan',
    group: 'block',
    content: 'inline*',
    parseHTML() {
      return [{ tag: 'span' }]
    },
    renderHTML({ HTMLAttributes }) {
      return [
        'span',
        {
          ...HTMLAttributes,
          ...(className ? { class: className } : {}),
        },
        0,
      ]
    },
  })
}

/**
 * Creates a TipTap document node that restricts content to a single block type.
 * Used for fields like "title" that should only allow one heading.
 */
function createSingleBlockDocument(config: SingleBlockConfig) {
  const content = config.tag === 'inline' ? 'inlineSpan' : config.tag
  return TiptapNode.create({
    name: 'doc',
    topNode: true,
    content,
  })
}

export interface EnabledFeatures {
  bold: boolean
  italic: boolean
  strike: boolean
  code: boolean
  highlight: boolean
  blockquote: boolean
  codeBlock: boolean
  bulletList: boolean
  orderedList: boolean
  heading: boolean
  textAlign: boolean
}

const ALL_ENABLED: EnabledFeatures = {
  bold: true,
  italic: true,
  strike: true,
  code: true,
  highlight: true,
  blockquote: true,
  codeBlock: true,
  bulletList: true,
  orderedList: true,
  heading: true,
  textAlign: true,
}

const NONE_ENABLED: EnabledFeatures = {
  bold: false,
  italic: false,
  strike: false,
  code: false,
  highlight: false,
  blockquote: false,
  codeBlock: false,
  bulletList: false,
  orderedList: false,
  heading: false,
  textAlign: false,
}

const ALIGN_ITEMS = new Set<RichTextToolbarItem>([
  'alignLeft',
  'alignCenter',
  'alignRight',
  'alignJustify',
])

const classOrEmpty = (cls: string | undefined) =>
  cls ? { HTMLAttributes: { class: cls } } : {}

function applyFeatureItem(out: EnabledFeatures, item: RichTextToolbarItem) {
  if (item === 'separator') return
  if (item === 'tags') {
    out.heading = true
    return
  }
  if (ALIGN_ITEMS.has(item)) {
    out.textAlign = true
    return
  }
  if (item in out) {
    ;(out as unknown as Record<string, boolean>)[item] = true
  }
}

export function resolveEnabledFeatures(
  features?: RichTextFieldMeta['features'],
): EnabledFeatures {
  if (features === undefined || features === 'auto') {
    return { ...ALL_ENABLED }
  }
  const out: EnabledFeatures = { ...NONE_ENABLED }
  for (const entry of features) {
    if (Array.isArray(entry)) {
      for (const item of entry) applyFeatureItem(out, item)
    } else {
      applyFeatureItem(out, entry as RichTextToolbarItem)
    }
  }
  return out
}

export interface BuildExtensionsOptions {
  nodeClasses?: RichTextNodeClasses | null
  singleBlock?: SingleBlockConfig | null
  features?: EnabledFeatures
  /** Replacement asset-node extension, e.g. the client variant with a React node view. */
  assetNode?: AnyExtension
  /** Replacement asset-link mark, e.g. the client variant with editor affordance styling. */
  assetLinkMark?: AnyExtension
  /**
   * Enable Tiptap's built-in undo/redo. Default: false.
   *
   * Note: The Yjs `Collaboration` extension provides its own history (and warns at
   * runtime if Tiptap's undoRedo is also active). This should only be enabled during the initial creation, in case
   * the editor is not yet bound to the global document.
   */
  undoRedo?: false | Record<string, never>
  /** `readonly` drops interaction-only plugins but keeps the schema identical to `editing`. Default: `editing`. */
  interaction?: 'readonly' | 'editing'
  /** Drop-cursor class, injected by the editor client so schema-only consumers stay CSS-free. */
  dropCursorClass?: string
}

function whenEnabled<T>(enabled: boolean, value: T): T | false {
  return enabled ? value : false
}

function buildStarterKitOptions(
  features: EnabledFeatures,
  nc: RichTextNodeClasses,
  singleBlock: SingleBlockConfig | null | undefined,
  undoRedo: false | Record<string, never>,
  interaction: 'readonly' | 'editing',
  dropCursorClass: string | undefined,
) {
  const readonly = interaction === 'readonly'
  const hasList = features.bulletList || features.orderedList
  return {
    undoRedo,
    document: singleBlock ? (false as const) : undefined,
    paragraph: {
      HTMLAttributes: { class: nc.paragraph },
    },
    heading: whenEnabled(features.heading, {
      HTMLAttributes: { class: nc.heading },
    }),
    bold: whenEnabled(features.bold, {}),
    italic: whenEnabled(features.italic, {}),
    strike: whenEnabled(features.strike, {}),
    code: whenEnabled(features.code, {}),
    bulletList: whenEnabled(features.bulletList, classOrEmpty(nc.bulletList)),
    orderedList: whenEnabled(
      features.orderedList,
      classOrEmpty(nc.orderedList),
    ),
    listItem: whenEnabled(hasList, classOrEmpty(nc.listItem)),
    listKeymap: whenEnabled(hasList && !readonly, {}),
    blockquote: whenEnabled(features.blockquote, classOrEmpty(nc.blockquote)),
    codeBlock: whenEnabled(features.codeBlock, classOrEmpty(nc.codeBlock)),
    hardBreak: classOrEmpty(nc.hardBreak),
    dropcursor: whenEnabled(!readonly, {
      color: false as const,
      class: dropCursorClass,
    }),
    ...(readonly
      ? {
          gapcursor: false as const,
          trailingNode: false as const,
          link: { openOnClick: false, autolink: false, linkOnPaste: false },
        }
      : {}),
  }
}

function buildOptionalExtensions(features: EnabledFeatures): Extensions {
  const exts: Extensions = []
  if (features.textAlign) {
    exts.push(
      TextAlign.configure({
        types: features.heading ? ['heading', 'paragraph'] : ['paragraph'],
        alignments: ['left', 'center', 'right', 'justify'],
      }),
    )
  }
  if (features.highlight) exts.push(Highlight)
  return exts
}

export function buildExtensions(options: BuildExtensionsOptions = {}) {
  const {
    nodeClasses,
    singleBlock,
    features = ALL_ENABLED,
    assetNode,
    assetLinkMark,
    undoRedo = false,
    interaction = 'editing',
    dropCursorClass,
  } = options

  const nc = nodeClasses ?? {}
  const exts: Extensions = [
    StarterKit.configure(
      buildStarterKitOptions(
        features,
        nc,
        singleBlock,
        undoRedo,
        interaction,
        dropCursorClass,
      ),
    ),
  ]
  if (singleBlock) exts.push(createSingleBlockDocument(singleBlock))
  exts.push(createInlineSpanNode(nc.inlineSpan))
  exts.push(
    Image.configure({
      HTMLAttributes: nc.image ? { class: nc.image } : {},
    }),
  )
  exts.push(assetNode ?? AssetNode.configure(classOrEmpty(nc.asset)))
  exts.push(
    assetLinkMark ?? AssetLinkMark.configure(classOrEmpty(nc.assetLink)),
  )
  exts.push(...buildOptionalExtensions(features))
  return exts
}
