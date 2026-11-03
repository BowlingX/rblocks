import type { DecorationAttrs } from '@tiptap/pm/view'

import { Extension } from '@tiptap/core'
import { defaultAwarenessStateFilter, yCursorPlugin } from '@tiptap/y-tiptap'
import * as Y from 'yjs'

import { parseAwarenessUser } from '#sync/awareness-user.js'
import { isOwnClient } from '#sync/client-group.js'

interface ScopedCollaborationCaretOptions<U = Record<string, unknown>> {
  provider: { awareness: unknown }
  /** Fragment this editor renders; carets resolving elsewhere never dispatch into it. */
  fragment?: Y.XmlFragment | null
  render: (user: U, clientId: number) => HTMLElement
  selectionRender: (user: U, clientId: number) => DecorationAttrs
}

export interface AwarenessLike {
  clientID?: number
  getLocalState?: () => Record<string, unknown> | null
  setLocalStateField: (field: string, value: unknown) => void
  getStates?: () => Map<number, Record<string, unknown>>
  [key: string]: unknown
}

export interface AwarenessChange {
  added: number[]
  updated: number[]
  removed: number[]
}

type AwarenessChangeHandler = (change: AwarenessChange, origin: unknown) => void

const CURSOR_FIELD = 'cursor'

function showsCaretOf(awareness: AwarenessLike) {
  return (currentClientId: number, userClientId: number, state: unknown) =>
    defaultAwarenessStateFilter(currentClientId, userClientId, state) &&
    !isOwnClient(awareness, userClientId, state) &&
    parseAwarenessUser((state as { user?: unknown } | null)?.user) !== null
}

type CursorAnchor = Y.AbstractType<unknown> | 'none' | 'unresolved'

interface CaretInfo {
  projection: string
  anchor?: CursorAnchor
}

// Awareness replaces state objects on every update, so all editors on one awareness share one resolution per state.
const caretInfos = new WeakMap<Record<string, unknown>, CaretInfo>()

function caretInfoOf(state: Record<string, unknown>) {
  let info = caretInfos.get(state)
  if (!info) {
    info = {
      projection: JSON.stringify([
        state['user'] ?? null,
        state['cursor'] ?? null,
      ]),
    }
    caretInfos.set(state, info)
  }
  return info
}

function resolveAnchor(state: Record<string, unknown>, doc: Y.Doc) {
  const anchor = (state['cursor'] as { anchor?: unknown } | null | undefined)
    ?.anchor
  if (!anchor) return 'none'
  const position = Y.createAbsolutePositionFromRelativePosition(
    Y.createRelativePositionFromJSON(anchor),
    doc,
  )
  return position?.type ?? 'unresolved'
}

// Unresolvable positions count as inside: the update that makes them resolvable may not have arrived yet.
function cursorInFragment(
  state: Record<string, unknown>,
  fragment: Y.XmlFragment | null | undefined,
) {
  if (!fragment) return true
  if (!fragment.doc) return false
  const info = caretInfoOf(state)
  info.anchor ??= resolveAnchor(state, fragment.doc)
  const { anchor } = info
  if (anchor === 'none') return false
  if (anchor === 'unresolved') return true
  return anchor === fragment || Y.isParentOf(fragment, anchor._item)
}

interface CaretEntry {
  projection: string
  inFragment: boolean
}

function updateCaret(
  carets: Map<number, CaretEntry>,
  id: number,
  state: Record<string, unknown> | undefined,
  fragment: Y.XmlFragment | null | undefined,
) {
  const prev = carets.get(id)
  if (!state) {
    carets.delete(id)
    return prev?.inFragment ?? true
  }
  const { projection } = caretInfoOf(state)
  if (projection === prev?.projection) return false
  const inFragment = cursorInFragment(state, fragment)
  carets.set(id, { projection, inFragment })
  return !prev || inFragment || prev.inFragment
}

/**
 * Wraps a Y.Awareness so `setLocalStateField('cursor', null)` only passes
 * through when this wrapper wrote the current cursor value; everything else
 * passes through unchanged.
 *
 * Several Tiptap editors here (canvas iframes, form panel, previews) share
 * one Y.XmlFragment under one awareness, which trips two unfixed
 * y-prosemirror bugs in `yCursorPlugin`:
 *
 * - Every non-focused editor clears the local `cursor` field whenever the
 *   position resolves in its fragment, so every keystroke ping-pongs O(N)
 *   awareness updates. https://github.com/yjs/y-prosemirror/issues/85
 * - `cursorStateField` (per-editor namespacing) is half-implemented —
 *   decorations and dedup still read the hardcoded `cursor` field, so using
 *   it makes carets invisible and breaks dedup.
 *   https://github.com/yjs/y-prosemirror/issues/86
 *
 * Last-writer ownership here fixes the ping-pong without forking
 * y-prosemirror.
 *
 * The wrapper also drops local-only `change` events (decorations render
 * remote clients only) and remote events whose changed clients kept an
 * identical `{user, cursor}` projection, so high-frequency presence fields
 * like mouse pointers never dispatch editor transactions.
 */
export function createScopedAwareness(
  awareness: AwarenessLike,
  fragment?: Y.XmlFragment | null,
) {
  let didWriteCursor = false
  const wrappedChangeHandlers = new WeakMap<
    AwarenessChangeHandler,
    AwarenessChangeHandler
  >()

  const wrapChangeHandler = (handler: AwarenessChangeHandler) => {
    let wrapped = wrappedChangeHandlers.get(handler)
    if (!wrapped) {
      const carets = new Map<number, CaretEntry>()

      const hasCaretRelevantChange = (ids: number[]) => {
        const own = awareness['clientID']
        const remoteIds = ids.filter((id) => id !== own)
        if (remoteIds.length === 0) return false
        const states = awareness.getStates?.()
        if (!states) return true
        let relevant = false
        for (const id of remoteIds) {
          if (updateCaret(carets, id, states.get(id), fragment)) {
            relevant = true
          }
        }
        return relevant
      }

      wrapped = (change, origin) => {
        const ids = [...change.added, ...change.updated, ...change.removed]
        if (ids.length > 0 && !hasCaretRelevantChange(ids)) return
        handler(change, origin)
      }
      wrappedChangeHandlers.set(handler, wrapped)
    }
    return wrapped
  }

  return new Proxy(awareness, {
    get(target, prop, receiver) {
      if (prop === 'setLocalStateField') {
        return (field: string, value: unknown) => {
          if (field === CURSOR_FIELD) {
            if (value == null && !didWriteCursor) return
            didWriteCursor = value != null
          }
          target.setLocalStateField(field, value)
        }
      }
      if (prop === 'on' || prop === 'off') {
        const method = Reflect.get(target, prop, receiver) as (
          event: string,
          handler: unknown,
        ) => unknown
        return (event: string, handler: unknown) => {
          const effective =
            event === 'change'
              ? wrapChangeHandler(handler as AwarenessChangeHandler)
              : handler
          return method.call(target, event, effective)
        }
      }
      const v = Reflect.get(target, prop, receiver)
      return typeof v === 'function' ? v.bind(target) : v
    },
  })
}

const baseScopedCollaborationCaret =
  Extension.create<ScopedCollaborationCaretOptions>({
    name: 'scopedCollaborationCaret',
    priority: 999,

    addOptions() {
      return {
        provider:
          null as unknown as ScopedCollaborationCaretOptions['provider'],
        fragment: null,
        render: () => document.createElement('span'),
        selectionRender: () => ({}),
      }
    },

    onCreate() {
      if (!this.options.provider) {
        throw new Error(
          'The "provider" option is required for ScopedCollaborationCaret',
        )
      }
    },

    addProseMirrorPlugins() {
      const { provider, fragment, render, selectionRender } = this.options
      const awareness = provider.awareness as AwarenessLike | null
      if (!awareness) return []
      const scopedAwareness = createScopedAwareness(awareness, fragment)
      return [
        yCursorPlugin(
          scopedAwareness as unknown as Parameters<typeof yCursorPlugin>[0],
          {
            awarenessStateFilter: showsCaretOf(awareness),
            cursorBuilder: render,
            selectionBuilder: selectionRender,
          },
        ),
      ]
    },
  })

export const ScopedCollaborationCaret = baseScopedCollaborationCaret as Omit<
  typeof baseScopedCollaborationCaret,
  'configure'
> & {
  configure<U = Record<string, unknown>>(
    options: ScopedCollaborationCaretOptions<U>,
  ): typeof baseScopedCollaborationCaret
}
