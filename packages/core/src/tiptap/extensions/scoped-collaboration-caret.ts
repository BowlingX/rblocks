import type { DecorationAttrs } from '@tiptap/pm/view'

import { Extension } from '@tiptap/core'
import { yCursorPlugin } from '@tiptap/y-tiptap'

interface ScopedCollaborationCaretOptions<U = Record<string, unknown>> {
  provider: { awareness: unknown }
  user: U
  render: (user: U) => HTMLElement
  selectionRender: (user: U) => DecorationAttrs
}

export interface AwarenessLike {
  setLocalStateField: (field: string, value: unknown) => void
  [key: string]: unknown
}

const CURSOR_FIELD = 'cursor'

/**
 * Wraps a Y.Awareness so that `setLocalStateField('cursor', null)` only
 * passes through when this wrapper instance was the one that wrote the
 * current cursor value. All other reads/writes pass through unchanged.
 *
 * We hit this because the CMS renders the same document across multiple
 * viewports simultaneously (canvas iframes, form panel, previews), so
 * several Tiptap editors end up bound to the *same* Y.XmlFragment under one
 * shared Hocuspocus provider/awareness. That setup triggers two unfixed
 * upstream bugs in y-prosemirror's `yCursorPlugin` (which
 * `@tiptap/extension-collaboration-caret` depends on):
 *
 * - With multiple editors on one awareness, every non-focused editor's
 *   `updateCursorInfo` clears the local `cursor` field whenever it sees one
 *   whose relative position resolves in its fragment — and because all our
 *   editors share the *same* Y.XmlFragment, every position resolves
 *   everywhere. Result: an O(N) awareness ping-pong on every keystroke.
 *   https://github.com/yjs/y-prosemirror/issues/85 (closed, not planned)
 *
 * - The plugin's `cursorStateField` parameter (which would namespace cursor
 *   data per editor) is half-implemented: writes use it but
 *   `createDecorations` and the dedup check still read the hardcoded
 *   `cursor` field. So changing it makes carets invisible AND breaks dedup.
 *   https://github.com/yjs/y-prosemirror/issues/86
 *   https://github.com/yjs/y-prosemirror/pull/159 (closed, not merged)
 *
 * Last-writer-ownership at the awareness layer fixes the ping-pong without
 * forking y-prosemirror or relying on the broken `cursorStateField` knob.
 */
export function createScopedAwareness(awareness: AwarenessLike) {
  let didWriteCursor = false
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
        user: {},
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
      const { provider, user, render, selectionRender } = this.options
      const awareness = provider.awareness as AwarenessLike | null
      if (!awareness) return []
      const scopedAwareness = createScopedAwareness(awareness)
      scopedAwareness.setLocalStateField('user', user)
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
