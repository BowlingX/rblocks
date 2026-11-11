import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'
import type * as Y from 'yjs'

import {
  createStructuredCache,
  ensureRootObserved,
  getStructured,
} from '@rblocks/core/internal/cms/renderer/props-cache.js'
import { createBurstScheduler } from '@rblocks/core/internal/utils/burst-scheduler.js'
import {
  isRichText,
  isRichTextPlaceholder,
  RICH_TEXT_PLACEHOLDER,
} from '@rblocks/core/internal/yjs/proxy/richtext.js'
import { ITEM_ID_KEY } from '@rblocks/core/internal/yjs/proxy/types.js'
import { getYTarget } from '@rblocks/core/internal/yjs/proxy/unwrap.js'

type XmlNode = Y.XmlElement | Y.XmlText

const PREVIEW_LENGTH = 160

const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' })

function isText(node: XmlNode): node is Y.XmlText {
  return 'toDelta' in node
}

function textOf(node: Y.XmlText) {
  const runs = node.toDelta() as { insert: unknown }[]
  return runs
    .map(({ insert }) => (typeof insert === 'string' ? insert : ''))
    .join('')
}

function inlineText(node: XmlNode): string {
  if (isText(node)) return textOf(node)
  const inner = node.slice()
  if (inner.length === 0) return ' '
  return inner.map((child) => inlineText(child)).join('')
}

function* textBlocks(parent: Y.XmlFragment): Generator<XmlNode[]> {
  const nodes = parent.slice()
  if (nodes.some((node) => isText(node))) yield nodes
  else for (const node of nodes) yield* textBlocks(node as Y.XmlElement)
}

function clip(text: string, limit: number) {
  if (text.length <= limit) return text
  const end = graphemes.segment(text).containing(limit)?.index ?? 0
  return `${text.slice(0, end).trimEnd()}…`
}

/**
 * The start of a richtext field's text: a line per block with text, in
 * document order and with its whitespace collapsed, cut after `limit` with an
 * ellipsis. Reads the fragment's Yjs nodes up to the block that passes the
 * limit.
 */
export function richTextPreview(
  fragment: Y.XmlFragment,
  limit = PREVIEW_LENGTH,
) {
  let text = ''
  for (const block of textBlocks(fragment)) {
    const line = block
      .map((node) => inlineText(node))
      .join('')
      .replaceAll(/\s+/gu, ' ')
      .trim()
    if (line === '') continue
    text = text === '' ? line : `${text}\n${line}`
    if (text.length > limit) break
  }
  return clip(text, limit)
}

const cache = createStructuredCache()

function previewedMarker(value: unknown) {
  if (!isRichText(value)) return
  return { ...RICH_TEXT_PLACEHOLDER, text: richTextPreview(value.fragment) }
}

/**
 * A node's props as core's form snapshot reads them, each richtext marker
 * with the start of its field's text. A marker is read again only once its
 * fragment changed; the web form's own snapshot stays without text.
 */
export function previewedFormSnapshot(proxy: unknown) {
  const target = getYTarget(proxy)
  if (!target) return
  ensureRootObserved(target)
  return getStructured(proxy, undefined, '', previewedMarker, cache) as Record<
    string,
    unknown
  >
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

/**
 * A form value with every richtext marker bare, as core's form session
 * compares it with its own snapshot: a marker that came back with text would
 * read as an edit of its field.
 */
export function withoutPreviews<Value>(value: Value): Value {
  if (Array.isArray(value)) {
    return value.map((item) => withoutPreviews(item)) as Value
  }
  if (!isRecord(value)) return value
  if (isRichTextPlaceholder(value)) return { ...RICH_TEXT_PLACEHOLDER } as Value
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [key, withoutPreviews(item)]),
  ) as Value
}

function itemId(value: unknown) {
  return isRecord(value) ? value[ITEM_ID_KEY] : undefined
}

/**
 * `value` with the markers `live` holds in the same places, for a held-back
 * form whose own carry no text. List items pair by their id, and by their
 * place where they have none.
 */
export function withPreviewsOf<Value>(value: Value, live: unknown): Value {
  if (isRichTextPlaceholder(value)) {
    return (isRichTextPlaceholder(live) ? live : value) as Value
  }
  if (Array.isArray(value)) {
    const items: unknown[] = Array.isArray(live) ? live : []
    const byId = new Map(items.map((item) => [itemId(item), item]))
    return value.map((item, index) => {
      const id = itemId(item)
      return withPreviewsOf(
        item,
        id === undefined ? items[index] : byId.get(id),
      )
    }) as Value
  }
  if (!isRecord(value)) return value
  const source = isRecord(live) ? live : {}
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [
      key,
      withPreviewsOf(item, source[key]),
    ]),
  ) as Value
}

/**
 * Calls `settled` once the edits inside a node's richtext fields have
 * paused, and returns what stops it. The tree leaves those edits out of its
 * node events, so typing reaches the previews only through this.
 */
export function onSettledEdits(
  doc: PageDocument<SchemaRegistry>,
  nodeId: string,
  settled: () => void,
) {
  const burst = createBurstScheduler(settled, {
    quietMs: 250,
    maxWaitMs: 1000,
  })
  const afterTransaction = ({ changed, changedParentTypes }: Y.Transaction) => {
    const below: ReadonlyMap<unknown, unknown> = changedParentTypes
    const props = getYTarget(doc.getNodeProps(nodeId))
    if (!props || !below.has(props)) return
    for (const type of changed.keys()) {
      if ('toDOM' in type) {
        burst.schedule()
        return
      }
    }
  }
  doc.ydoc.on('afterTransaction', afterTransaction)
  return () => {
    doc.ydoc.off('afterTransaction', afterTransaction)
    burst.cancel()
  }
}
