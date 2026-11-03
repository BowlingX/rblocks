'use client'

import { useEffect, useMemo } from 'react'

import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import { focusEditorAt } from '@rblocks/core/internal/cms/renderer/use-activated-editor.js'

import {
  activeField,
  refocus,
  type RichtextState,
  type RichtextStore,
} from './richtext-store.js'
import { type RichtextHost, useRichtextBridge } from './use-richtext-bridge.js'

type Doc = PageDocument<SchemaRegistry>

function fullScreenHost(store: RichtextStore): RichtextHost {
  return {
    activate: (field, selection) =>
      refocus(store, { ...field, frameId: null }, selection),
    deactivate: () => activeField(store)?.editor.commands.blur(),
    project: (rect) => rect,
  }
}

function focusOnceAttached(store: RichtextStore) {
  let focused = false
  const focus = ({ target, editor }: RichtextState) => {
    if (focused || !target || !editor) return
    focused = true
    queueMicrotask(() => focusEditorAt(editor, target.initialSelection))
  }
  focus(store.getState())
  return store.subscribe(focus)
}

/**
 * The richtext of the full screen editor: its one field takes the caret at
 * the target's initial selection once its editor mounted, native's
 * `richtext.*` messages edit it, `richtext.activate` moves its caret and
 * `richtext.deactivate` blurs it.
 */
export function useFullScreenRichtext(doc: Doc, store: RichtextStore) {
  useEffect(() => focusOnceAttached(store), [store])
  const host = useMemo(() => fullScreenHost(store), [store])
  useRichtextBridge(doc, store, host)
}
