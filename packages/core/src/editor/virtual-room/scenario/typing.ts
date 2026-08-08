import * as Y from 'yjs'

import type { PageDocument, SchemaRegistry } from '#cms'
import type { ProseMirrorJSON } from '#schema'

import { singleBlockNodeName } from '#tiptap/extensions'

import type { TypeAction } from './actions.js'

import { delay } from './timing.js'

const EMPTY_PARAGRAPH_DOC: ProseMirrorJSON = {
  type: 'doc',
  content: [{ type: 'paragraph', content: [] }],
}

const DEFAULT_CPS = 30

function lastBlockElement(fragment: Y.XmlFragment): Y.XmlElement | null {
  for (let index = fragment.length - 1; index >= 0; index--) {
    const child = fragment.get(index)
    if (child instanceof Y.XmlElement) return child
  }
  return null
}

function lastText(element: Y.XmlElement): Y.XmlText | null {
  for (let index = element.length - 1; index >= 0; index--) {
    const child = element.get(index)
    if (child instanceof Y.XmlText) return child
  }
  return null
}

function seedBlock(
  doc: PageDocument<SchemaRegistry>,
  nodeId: string,
  path: string,
  seed: ProseMirrorJSON | undefined,
): Y.XmlElement {
  const first = seed?.content?.[0]
  if (first) {
    const element = new Y.XmlElement(first.type)
    for (const [key, value] of Object.entries(first.attrs ?? {})) {
      element.setAttribute(key, value as never)
    }
    return element
  }
  const meta = doc.getNodeFieldMeta(nodeId, path)
  const tag = meta?.widget === 'richtext' ? meta.singleBlock?.tag : undefined
  return new Y.XmlElement(tag ? singleBlockNodeName(tag) : 'paragraph')
}

export function ensureTypingTarget(
  doc: PageDocument<SchemaRegistry>,
  nodeId: string,
  path: string,
  seed?: ProseMirrorJSON,
): Y.XmlText | null {
  if (!doc.getNode(nodeId)) return null
  let fragment = doc.getRichTextFragment(nodeId, path)
  if (!fragment) {
    doc.setNodeField(nodeId, path, seed ?? EMPTY_PARAGRAPH_DOC)
    fragment = doc.getRichTextFragment(nodeId, path)
    if (!fragment) return null
  }
  let block = lastBlockElement(fragment)
  if (!block) {
    const created = seedBlock(doc, nodeId, path, seed)
    const target = fragment
    doc.ydoc.transact(() => {
      target.insert(target.length, [created])
    })
    block = created
  }
  const existing = lastText(block)
  if (existing) return existing
  const text = new Y.XmlText()
  const target = block
  doc.ydoc.transact(() => {
    target.insert(target.length, [text])
  })
  return text
}

export function typingIntervalMs(
  cps: number | undefined,
  jitter: number | undefined,
) {
  const base = 1000 / Math.max(cps ?? DEFAULT_CPS, 1)
  if (!jitter) return base
  return base * (1 + (Math.random() * 2 - 1) * Math.min(jitter, 1))
}

export async function typeIntoField(
  context: {
    doc: PageDocument<SchemaRegistry>
    signal: AbortSignal
    reducedMotion: boolean
  },
  nodeId: string,
  action: TypeAction,
): Promise<void> {
  const { doc, signal, reducedMotion } = context
  const characters = [...action.text]
  if (characters.length === 0) return

  if (reducedMotion) {
    const target = ensureTypingTarget(doc, nodeId, action.path, action.seed)
    if (!target) return
    doc.ydoc.transact(() => {
      target.insert(target.length, action.text)
    })
    return
  }

  for (const character of characters) {
    const target = ensureTypingTarget(doc, nodeId, action.path, action.seed)
    if (!target) return
    doc.ydoc.transact(() => {
      target.insert(target.length, character)
    })
    // oxlint-disable-next-line no-await-in-loop
    await delay(typingIntervalMs(action.cps, action.jitter), signal)
  }
}
