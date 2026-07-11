import type { Editor } from '@tiptap/core'
import type { EditorState } from '@tiptap/pm/state'
import type { EditorView } from '@tiptap/pm/view'

import { Plugin, PluginKey } from '@tiptap/pm/state'

export interface SlashRange {
  from: number
  to: number
  query: string
}

export interface SlashTriggerState {
  range: SlashRange | null
  dismissedFrom: number | null
}

export type SlashKeyHandler = (
  event: KeyboardEvent,
  range: SlashRange,
) => boolean

const SLASH_QUERY_PATTERN = /(?:^|\s)(\/(\S*))$/u
const LEAF_TEXT = '￼'

export function findSlashRange(state: EditorState): SlashRange | null {
  const { empty, $from } = state.selection
  if (!empty) return null
  const parent = $from.parent
  if (!parent.isTextblock || parent.type.spec['code']) return null
  const textBefore = parent.textBetween(
    0,
    $from.parentOffset,
    undefined,
    LEAF_TEXT,
  )
  const match = SLASH_QUERY_PATTERN.exec(textBefore)
  if (!match) return null
  return {
    from: $from.pos - match[1]!.length,
    to: $from.pos,
    query: match[2]!,
  }
}

export function isSlashActive(
  state: SlashTriggerState | null | undefined,
): boolean {
  return !!state?.range && state.dismissedFrom === null
}

// ProseMirror synthesizes key events from unparseable DOM mutations
// (readDOMChange) as plain `Event`s — those must never drive menu
// navigation. Detected via a missing KeyboardEvent API because
// `instanceof` fails across the canvas iframe realm.
function isRealKeyboardEvent(event: KeyboardEvent): boolean {
  return typeof event.getModifierState === 'function'
}

function shouldForwardKey(
  view: EditorView,
  event: KeyboardEvent,
  state: SlashTriggerState | undefined,
): state is SlashTriggerState & { range: SlashRange } {
  return (
    view.editable &&
    isRealKeyboardEvent(event) &&
    !!state?.range &&
    isSlashActive(state)
  )
}

export function dispatchSlashMenuMeta(
  editor: Editor | null,
  menuKey: string,
  action: 'hide' | 'updatePosition',
) {
  if (!editor || editor.isDestroyed) return
  editor.view.dispatch(editor.state.tr.setMeta(menuKey, action))
}

interface CreateSlashTriggerOptions {
  /** The mount's menu plugin key; a `'hide'` meta on it dismisses the trigger. */
  menuKey: string
  getHandler: () => SlashKeyHandler | null
}

export interface SlashTrigger {
  key: PluginKey<SlashTriggerState>
  plugin: Plugin<SlashTriggerState>
}

export function createSlashTrigger({
  menuKey,
  getHandler,
}: CreateSlashTriggerOptions): SlashTrigger {
  const key = new PluginKey<SlashTriggerState>(`slash-trigger-${menuKey}`)
  const plugin = new Plugin<SlashTriggerState>({
    key,
    state: {
      init: (_config, state) => ({
        range: findSlashRange(state),
        dismissedFrom: null,
      }),
      apply: (tr, prev, _oldState, newState) => {
        const range = findSlashRange(newState)
        let dismissedFrom =
          prev.dismissedFrom === null
            ? null
            : tr.mapping.map(prev.dismissedFrom)
        if (tr.getMeta(menuKey) === 'hide') {
          dismissedFrom = range?.from ?? null
        }
        if (dismissedFrom !== null && range?.from !== dismissedFrom) {
          dismissedFrom = null
        }
        return { range, dismissedFrom }
      },
    },
    props: {
      handleKeyDown: (view, event) => {
        const state = key.getState(view.state)
        if (!shouldForwardKey(view, event, state)) return false
        const handled = getHandler()?.(event, state.range) ?? false
        if (handled && event.key === 'Escape') event.stopPropagation()
        return handled
      },
    },
  })
  return { key, plugin }
}
