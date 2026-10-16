import {
  Node as TiptapNode,
  type AnyExtension,
  type Extensions,
} from '@tiptap/core'
import { CodeBlock } from '@tiptap/extension-code-block'
import { Highlight } from '@tiptap/extension-highlight'
import { Image } from '@tiptap/extension-image'
import { ListItem } from '@tiptap/extension-list'
import { TextAlign } from '@tiptap/extension-text-align'
import { StarterKit } from '@tiptap/starter-kit'

import type {
  RichTextFieldMeta,
  RichTextNodeClasses,
  RichTextToolbarItem,
  SingleBlockConfig,
} from '#schema'

import { isCodeLanguage } from '../renderers/code-language.js'
import { isTextAlignment, TEXT_ALIGNMENTS } from '../renderers/text-align.js'
import { ASSET_NODE_NAME } from './asset-attrs.js'
import { AssetNode } from './asset-node.js'
import { LinkMark } from './link-mark.js'

// Image's addNodeView returns null without resize, which tiptap registers as an `undefined` node view that redraws each editor on mount.
const StaticImage = Image.extend({ addNodeView: null })

const AssetListItem = ListItem.extend({
  content: `(paragraph | ${ASSET_NODE_NAME}) block*`,
})

const CheckedCodeBlock = CodeBlock.extend({
  renderHTML(props) {
    const { node } = props
    const { language } = node.attrs
    if (language == null || isCodeLanguage(language)) {
      return this.parent!(props)
    }
    const attrs = { ...node.attrs, language: null }
    return this.parent!({
      ...props,
      node: node.type.create(attrs, node.content, node.marks),
    })
  },
})

const CheckedTextAlign = TextAlign.extend({
  addGlobalAttributes() {
    const globals = this.parent?.() ?? []
    for (const global of globals) {
      global.attributes['textAlign'] = {
        ...global.attributes['textAlign'],
        renderHTML: ({ textAlign }) =>
          isTextAlignment(textAlign)
            ? { style: `text-align: ${textAlign}` }
            : {},
      }
    }
    return globals
  },
})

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

/** ProseMirror node name backing a `singleBlock` tag. */
export function singleBlockNodeName(tag: SingleBlockConfig['tag']) {
  return tag === 'inline' ? 'inlineSpan' : tag
}

/** Restricts editor content to a single block type, e.g. a "title" field limited to one heading. */
function createSingleBlockDocument(config: SingleBlockConfig) {
  const content = singleBlockNodeName(config.tag)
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
  link: boolean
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
  link: true,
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
  link: false,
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
  /** Replacement link mark, e.g. the client variant with the asset proxy base. */
  linkMark?: AnyExtension
  /**
   * Enable Tiptap's built-in undo/redo. Default: false — `CollaborationSync`
   * brings its own history and warns when both are active, so only enable this
   * for editors not bound to the global document.
   */
  undoRedo?: false | Record<string, never>
  /** Drop-cursor class, injected by the editor client so schema-only consumers stay CSS-free. */
  dropCursorClass?: string
}

const hasList = (features: EnabledFeatures) =>
  features.bulletList || features.orderedList

function whenEnabled<T>(enabled: boolean, value: T): T | false {
  return enabled ? value : false
}

function buildStarterKitOptions(
  features: EnabledFeatures,
  nc: RichTextNodeClasses,
  singleBlock: SingleBlockConfig | null | undefined,
  undoRedo: false | Record<string, never>,
  dropCursorClass: string | undefined,
) {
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
    listItem: false as const,
    listKeymap: whenEnabled(hasList(features), {}),
    blockquote: whenEnabled(features.blockquote, classOrEmpty(nc.blockquote)),
    codeBlock: false as const,
    hardBreak: classOrEmpty(nc.hardBreak),
    dropcursor: { color: false as const, class: dropCursorClass },
    trailingNode: false as const,
    link: false as const,
  }
}

function buildOptionalExtensions(
  features: EnabledFeatures,
  nc: RichTextNodeClasses,
): Extensions {
  const exts: Extensions = []
  if (hasList(features)) {
    exts.push(AssetListItem.configure(classOrEmpty(nc.listItem)))
  }
  if (features.textAlign) {
    exts.push(
      CheckedTextAlign.configure({
        types: features.heading ? ['heading', 'paragraph'] : ['paragraph'],
        alignments: [...TEXT_ALIGNMENTS],
      }),
    )
  }
  if (features.codeBlock) {
    exts.push(CheckedCodeBlock.configure(classOrEmpty(nc.codeBlock)))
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
    linkMark,
    undoRedo = false,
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
        dropCursorClass,
      ),
    ),
  ]
  if (singleBlock) exts.push(createSingleBlockDocument(singleBlock))
  exts.push(
    createInlineSpanNode(nc.inlineSpan),
    StaticImage.configure({
      HTMLAttributes: nc.image ? { class: nc.image } : {},
    }),
    assetNode ?? AssetNode.configure(classOrEmpty(nc.asset)),
    // Unconditional, like the asset node: y-tiptap answers a mark missing from
    // the schema by deleting the item from the shared document.
    linkMark ?? LinkMark.configure(classOrEmpty(nc.link)),
    ...buildOptionalExtensions(features, nc),
  )
  return exts
}
