import * as Y from 'yjs'

import type { PageDocument, SchemaRegistry } from '#cms'
import type { ProseMirrorJSON } from '#schema'

import { getRichTextMetaFromFieldMeta } from '#cms/richtext/schema-meta.js'
import { singleBlockNodeName } from '#tiptap/extensions'

import type { TypeAction } from './actions.js'

import { delay } from './timing.js'

const EMPTY_PARAGRAPH_DOC: ProseMirrorJSON = {
  type: 'doc',
  content: [{ type: 'paragraph', content: [] }],
}

const DEFAULT_CPS = 30

function lastChildOf<T>(
  parent: Y.XmlFragment,
  type: abstract new (...args: never[]) => T,
) {
  for (let index = parent.length - 1; index >= 0; index--) {
    const child = parent.get(index)
    if (child instanceof type) return child
  }
  return null
}

function seedBlock(
  doc: PageDocument<SchemaRegistry>,
  nodeId: string,
  path: string,
  seed: ProseMirrorJSON | undefined,
) {
  const first = seed?.content?.[0]
  if (first) {
    const element = new Y.XmlElement(first.type)
    for (const [key, value] of Object.entries(first.attrs ?? {})) {
      element.setAttribute(key, value as never)
    }
    return element
  }
  const tag = getRichTextMetaFromFieldMeta(doc.getNodeFieldMeta(nodeId, path))
    .singleBlock?.tag
  return new Y.XmlElement(tag ? singleBlockNodeName(tag) : 'paragraph')
}

export function ensureTypingTarget(
  doc: PageDocument<SchemaRegistry>,
  nodeId: string,
  path: string,
  seed?: ProseMirrorJSON,
) {
  if (!doc.getNode(nodeId)) return null
  let fragment = doc.getRichTextFragment(nodeId, path)
  if (!fragment) {
    doc.setNodeField(nodeId, path, seed ?? EMPTY_PARAGRAPH_DOC)
    fragment = doc.getRichTextFragment(nodeId, path)
    if (!fragment) return null
  }
  let block = lastChildOf(fragment, Y.XmlElement)
  if (!block) {
    const created = seedBlock(doc, nodeId, path, seed)
    const target = fragment
    doc.ydoc.transact(() => {
      target.insert(target.length, [created])
    })
    block = created
  }
  const existing = lastChildOf(block, Y.XmlText)
  if (existing) return existing
  const text = new Y.XmlText()
  const target = block
  doc.ydoc.transact(() => {
    target.insert(target.length, [text])
  })
  return text
}

export function typingDurationMs({ text, cps }: TypeAction) {
  return [...text].length * typingIntervalMs(cps)
}

export function typingIntervalMs(cps: number | undefined, jitter?: number) {
  const base = 1000 / Math.max(cps ?? DEFAULT_CPS, 1)
  if (!jitter) return base
  return base * (1 + (Math.random() * 2 - 1) * Math.min(jitter, 1))
}

export async function typeIntoField(
  context: {
    doc: PageDocument<SchemaRegistry>
    signal: AbortSignal
  },
  nodeId: string,
  action: TypeAction,
) {
  const { doc, signal } = context
  const characters = [...action.text]
  if (characters.length === 0) return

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
