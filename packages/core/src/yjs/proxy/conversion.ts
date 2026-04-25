import type { JSONContent } from '@tiptap/core'

import { prosemirrorJSONToYXmlFragment } from 'y-prosemirror'
import * as Y from 'yjs'

import { isProseMirrorJson } from '#tiptap/json.js'

import type { ConversionContext } from './types.js'

import {
  type FragmentSnapshot,
  cloneFragmentChildren,
  reassignFragmentIds,
  resolveFragmentById,
} from './fragment-registry.js'
import { getPmSchema } from './pm-schema.js'
import {
  getPlaceholderRef,
  isRichText,
  isRichTextPlaceholder,
} from './richtext.js'

const EMPTY_SNAPSHOTS: ReadonlyMap<string, FragmentSnapshot> = new Map()

export function cloneFragmentContent(
  source: Y.XmlFragment,
  target: Y.XmlFragment,
) {
  target.insert(0, cloneFragmentChildren(source))
}

export function cloneIfAttached(
  fragment: Y.XmlFragment,
  ctx?: ConversionContext,
): Y.XmlFragment {
  if (fragment.doc === null) return fragment
  const next = new Y.XmlFragment()
  if (ctx) {
    const clones = (ctx.pendingFragmentClones ??= [])
    clones.push({ fragment: next, snapshot: fragment })
  } else {
    cloneFragmentContent(fragment, next)
  }
  return next
}

export function populateFragment(fragment: Y.XmlFragment, json: JSONContent) {
  const docJson = json.type === 'doc' ? json : { type: 'doc', content: [json] }
  prosemirrorJSONToYXmlFragment(getPmSchema(), docJson, fragment)
}

export function processPendingFragments(ctx: ConversionContext) {
  for (const { fragment, json } of ctx.pendingFragments) {
    populateFragment(fragment, json)
  }
  ctx.pendingFragments.length = 0
  if (ctx.pendingFragmentClones) {
    for (const { fragment, snapshot } of ctx.pendingFragmentClones) {
      fragment.insert(0, cloneFragmentChildren(snapshot))
    }
    ctx.pendingFragmentClones.length = 0
  }
  if (ctx.pendingIdReassignments?.length) {
    reassignFragmentIds(ctx.pendingIdReassignments)
    ctx.pendingIdReassignments.length = 0
  }
}

export function collectPlaceholderRefs(value: unknown, refs: Set<string>) {
  if (value === null || typeof value !== 'object') return
  if (value instanceof Y.AbstractType || isRichText(value)) {
    return
  }
  const ref = getPlaceholderRef(value)
  if (ref !== null) {
    refs.add(ref)
    return
  }
  if (Array.isArray(value)) {
    for (const item of value) collectPlaceholderRefs(item, refs)
  } else {
    for (const val of Object.values(value)) collectPlaceholderRefs(val, refs)
  }
}

export function snapshotPlaceholderRefs(
  items: unknown[],
): Map<string, FragmentSnapshot> {
  const refs = new Set<string>()
  for (const item of items) collectPlaceholderRefs(item, refs)
  if (refs.size === 0) {
    return EMPTY_SNAPSHOTS as Map<string, FragmentSnapshot>
  }

  const snapshots = new Map<string, FragmentSnapshot>()
  let tempDoc: Y.Doc | null = null
  for (const ref of refs) {
    const fragment = resolveFragmentById(ref)
    if (!fragment) continue
    tempDoc ??= new Y.Doc()
    const snapshot = tempDoc.getXmlFragment(ref)
    snapshot.insert(0, cloneFragmentChildren(fragment))
    snapshots.set(ref, snapshot)
  }
  return snapshots
}

export function toYjs(
  value: unknown,
  ctx?: ConversionContext,
  snapshots?: Map<string, FragmentSnapshot>,
): unknown {
  if (value === null || value === undefined) return null
  if (typeof value !== 'object') return value

  if (isRichText(value)) {
    return cloneIfAttached(value.fragment, ctx)
  }

  if (value instanceof Y.XmlFragment) {
    return cloneIfAttached(value, ctx)
  }

  if (value instanceof Y.Map || value instanceof Y.Array) {
    return value
  }

  if (isRichTextPlaceholder(value)) {
    if (snapshots) {
      const ref = getPlaceholderRef(value)
      if (ref) {
        const snapshot = snapshots.get(ref)
        if (snapshot) {
          const fragment = new Y.XmlFragment()
          if (ctx) {
            const clones = (ctx.pendingFragmentClones ??= [])
            clones.push({ fragment, snapshot })
          }
          return fragment
        }
      }
    }
    return null
  }

  if (isProseMirrorJson(value)) {
    const fragment = new Y.XmlFragment()
    if (ctx) {
      ctx.pendingFragments.push({ fragment, json: value })
    }
    return fragment
  }

  if (Array.isArray(value)) {
    const converted = value.map((v) => toYjs(v, ctx, snapshots))
    return Y.Array.from(converted as Y.ContentType[])
  }

  const entries: [string, unknown][] = []
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    entries.push([k, toYjs(v, ctx, snapshots)])
  }
  return new Y.Map(entries)
}
