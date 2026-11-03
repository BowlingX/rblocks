'use client'

import { useMemo } from 'react'

import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import { useRichtext } from './richtext-context.js'
import { activeField, refocus, type RichtextStore } from './richtext-store.js'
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

/**
 * The richtext of the full screen editor: native's `richtext.*` messages
 * edit its one field, `richtext.activate` moves its caret and
 * `richtext.deactivate` blurs it.
 */
export function useFullScreenRichtext(doc: Doc) {
  const store = useRichtext()
  const host = useMemo(() => fullScreenHost(store), [store])
  useRichtextBridge(doc, host)
}
