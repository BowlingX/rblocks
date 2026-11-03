'use client'

import { useEffect, useMemo } from 'react'

import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import { focusEditorAt } from '@rblocks/core/internal/cms/renderer/use-activated-editor.js'
import { fieldDomPath } from '@rblocks/core/internal/editor/presence/remote-editing/field-dom-path.js'

import {
  activeField,
  type RichtextState,
  type RichtextStore,
  sameField,
} from './richtext-store.js'
import { type RichtextHost, useRichtextBridge } from './use-richtext-bridge.js'

type Doc = PageDocument<SchemaRegistry>

function fullScreenHost(doc: Doc, store: RichtextStore): RichtextHost {
  return {
    activate({ nodeId, fieldPath }, selection) {
      const active = activeField(store)
      const field = {
        nodeId,
        fieldPath: fieldDomPath(doc, nodeId, fieldPath) ?? fieldPath,
      }
      if (!active || !sameField(active.target, field)) return false
      focusEditorAt(active.editor, selection)
      return true
    },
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
  const host = useMemo(() => fullScreenHost(doc, store), [doc, store])
  useRichtextBridge(store, host)
}
