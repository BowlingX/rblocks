import type { JSONContent } from '@tiptap/core'

import { Node as PmNode } from '@tiptap/pm/model'
import { prosemirrorToYXmlFragment } from '@tiptap/y-tiptap'
import * as Y from 'yjs'

import { isProseMirrorJson } from '#tiptap/json.js'

import { cloneFragmentIfAttached } from './clone.js'
import { buildContainer, isListContainer, mintKey } from './list.js'
import { getPmSchema } from './pm-schema.js'
import { isRichText, isRichTextPlaceholder } from './richtext.js'
import { ITEM_ID_KEY, type ConversionContext } from './types.js'

export function populateFragment(fragment: Y.XmlFragment, json: JSONContent) {
  const docJson = json.type === 'doc' ? json : { type: 'doc', content: [json] }
  const pmDoc = PmNode.fromJSON(getPmSchema(), docJson)
  const ydoc = fragment.doc
  if (ydoc) {
    ydoc.transact(() => {
      prosemirrorToYXmlFragment(pmDoc, fragment)
    })
    return
  }
  prosemirrorToYXmlFragment(pmDoc, fragment)
}

export function processPendingFragments(ctx: ConversionContext) {
  for (const { fragment, json } of ctx.pendingFragments) {
    populateFragment(fragment, json)
  }
  ctx.pendingFragments.length = 0
}

function hasProseMirrorContent(value: JSONContent): boolean {
  return Array.isArray(value.content) && value.content.length > 0
}

export function buildListContainer(
  value: unknown[],
  ctx: ConversionContext,
): Y.Map<unknown> {
  return buildContainer(
    value.map((el) => ({ key: mintKey(), value: toListItem(el, ctx) })),
  )
}

export function toYjs(value: unknown, ctx: ConversionContext): unknown {
  if (value === null || value === undefined) return value
  if (typeof value !== 'object') return value

  if (isRichText(value)) {
    return cloneFragmentIfAttached(value.fragment)
  }

  if (value instanceof Y.XmlFragment) {
    return cloneFragmentIfAttached(value)
  }

  if (
    value instanceof Y.Map ||
    value instanceof Y.Array ||
    isListContainer(value)
  ) {
    return value
  }

  if (isRichTextPlaceholder(value)) {
    return new Y.XmlFragment()
  }

  if (isProseMirrorJson(value)) {
    const fragment = new Y.XmlFragment()
    if (hasProseMirrorContent(value)) {
      ctx.pendingFragments.push({ fragment, json: value })
    }
    return fragment
  }

  if (Array.isArray(value)) {
    return buildListContainer(value, ctx)
  }

  const entries: [string, unknown][] = []
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (k === ITEM_ID_KEY) continue
    entries.push([k, toYjs(v, ctx)])
  }
  return new Y.Map(entries)
}

/**
 * Container items live in a `Y.Map`, which tolerates `undefined`; but a few
 * call sites still pass values straight to a `Y.Array` (e.g. ordering). Coerce
 * `undefined` to `null` so those never throw, mirroring Y.Array's JSON contract.
 */
export function toListItem(value: unknown, ctx: ConversionContext): unknown {
  const converted = toYjs(value, ctx)
  return converted === undefined ? null : converted
}
