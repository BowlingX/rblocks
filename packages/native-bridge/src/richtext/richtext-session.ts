'use client'

import { useEffect, useMemo } from 'react'

import { useBridge, useFrameChannel } from '#bridge'

import { useRichtext } from './richtext-context.js'
import {
  attachEditor,
  type FieldEditor,
  type FieldKey,
} from './richtext-store.js'
import {
  onToolStateChange,
  type ToolField,
  toolLayout,
  toolState,
} from './tool-model.js'

/**
 * The session of the field being edited, while its editor is active: hands
 * the editor to the surface, says `richtext.activated` with the field's tools
 * and `richtext.deactivated` when it ends, and reports `richtext.state`
 * whenever the tools change.
 */
export function useRichtextSession(
  editor: FieldEditor,
  { nodeId, fieldPath }: FieldKey,
  { singleBlock, features, assets }: ToolField,
) {
  const store = useRichtext()
  const { runtime } = useBridge()
  const layout = useMemo(
    () => toolLayout(editor, { singleBlock, features, assets }),
    [editor, singleBlock, features, assets],
  )
  useEffect(
    () => attachEditor(store, { nodeId, fieldPath }, editor),
    [store, nodeId, fieldPath, editor],
  )
  useEffect(() => {
    runtime.emit('richtext.activated', {
      nodeId,
      fieldPath,
      layout,
      state: toolState(editor, layout),
    })
    return () => runtime.emit('richtext.deactivated', { nodeId, fieldPath })
  }, [runtime, editor, layout, nodeId, fieldPath])
  const invalidate = useFrameChannel('richtext.state', () => ({
    state: toolState(editor, layout),
  }))
  useEffect(() => onToolStateChange(editor, invalidate), [editor, invalidate])
}
