import type { DecorationAttrs } from '@tiptap/pm/view'

import { Extension } from '@tiptap/core'
import { yCursorPlugin } from '@tiptap/y-tiptap'

interface ScopedCollaborationCaretOptions<U = Record<string, unknown>> {
  provider: { awareness: unknown }
  render: (user: U, clientId: number) => HTMLElement
  selectionRender: (user: U, clientId: number) => DecorationAttrs
}

export interface AwarenessLike {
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

function caretProjectionOf(state: Record<string, unknown> | undefined) {
  if (!state) return null
  return JSON.stringify([state['user'] ?? null, state['cursor'] ?? null])
}

function updateCaretProjection(
  cache: Map<number, string>,
  id: number,
  projection: string | null,
) {
  const changed = projection !== (cache.get(id) ?? null)
  if (projection === null) {
    cache.delete(id)
  } else {
    cache.set(id, projection)
  }
  return changed
}

/**
 * Wraps a Y.Awareness so `setLocalStateField('cursor', null)` only passes
 * through when this wrapper wrote the current cursor value; everything else
 * passes through unchanged.
 *
 * The CMS binds several Tiptap editors (canvas iframes, form panel,
 * previews) to the *same* Y.XmlFragment under one shared awareness, which
 * trips two unfixed y-prosemirror bugs in `yCursorPlugin`:
 *
 * - Every non-focused editor clears the local `cursor` field whenever the
 *   position resolves in its fragment — with a shared fragment that is
 *   always, so every keystroke ping-pongs O(N) awareness updates.
 *   https://github.com/yjs/y-prosemirror/issues/85 (closed, not planned)
 * - `cursorStateField` (per-editor namespacing) is half-implemented:
 *   decorations and dedup still read the hardcoded `cursor` field, so
 *   setting it makes carets invisible AND breaks dedup.
 *   https://github.com/yjs/y-prosemirror/issues/86
 *   https://github.com/yjs/y-prosemirror/pull/159 (closed, not merged)
 *
 * Last-writer ownership fixes the ping-pong without forking y-prosemirror.
 *
 * The wrapper also drops local-only `change` events from subscriptions made
 * through it: decorations render remote clients only, but each local write
 * would fan a meta transaction into every editor. Remote events whose changed
 * clients kept an identical `{user, cursor}` projection are dropped too, so
 * high-frequency presence fields (mouse pointers) never dispatch editor
 * transactions.
 */
export function createScopedAwareness(awareness: AwarenessLike) {
  let didWriteCursor = false
  const wrappedChangeHandlers = new WeakMap<
    AwarenessChangeHandler,
    AwarenessChangeHandler
  >()

  const wrapChangeHandler = (handler: AwarenessChangeHandler) => {
    let wrapped = wrappedChangeHandlers.get(handler)
    if (!wrapped) {
      const caretProjections = new Map<number, string>()

      const hasCaretRelevantChange = (ids: number[]) => {
        const states = awareness.getStates?.()
        if (!states) return true
        let relevant = false
        for (const id of ids) {
          const projection = caretProjectionOf(states.get(id))
          if (updateCaretProjection(caretProjections, id, projection)) {
            relevant = true
          }
        }
        return relevant
      }

      wrapped = (change, origin) => {
        const ids = [...change.added, ...change.updated, ...change.removed]
        const own = awareness['clientID']
        if (
          typeof own === 'number' &&
          ids.length > 0 &&
          ids.every((id) => id === own)
        ) {
          return
        }
        const relevant = hasCaretRelevantChange(ids)
        if (ids.length > 0 && !relevant && change.removed.length === 0) return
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
      const { provider, render, selectionRender } = this.options
      const awareness = provider.awareness as AwarenessLike | null
      if (!awareness) return []
      const scopedAwareness = createScopedAwareness(awareness)
      return [
        yCursorPlugin(
          scopedAwareness as unknown as Parameters<typeof yCursorPlugin>[0],
          {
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
