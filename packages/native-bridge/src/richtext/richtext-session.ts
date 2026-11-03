'use client'

import { useEffect, useMemo } from 'react'

import { useRendererContext } from '@rblocks/core/internal/cms/renderer/context.js'
import { fieldIndexPath } from '@rblocks/core/internal/editor/presence/remote-editing/field-dom-path.js'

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
 * and `richtext.deactivated` when it ends, both by the field's index path,
 * and reports `richtext.state` whenever the tools change.
 */
export function useRichtextSession(
  editor: FieldEditor,
  { nodeId, fieldPath }: FieldKey,
  { singleBlock, features, assets }: ToolField,
) {
  const store = useRichtext()
  const { doc } = useRendererContext()
  const { runtime } = useBridge()
  const layout = useMemo(
    () => toolLayout(editor, { singleBlock, features, assets }),
    [editor, singleBlock, features, assets],
  )
  useEffect(
    () => attachEditor(store, { nodeId, fieldPath }, editor),
    [store, nodeId, fieldPath, editor],
  )
  const activated = useMemo(
    () => ({ state: toolState(editor, layout) }),
    [editor, layout],
  )
  useEffect(() => {
    const field = {
      nodeId,
      fieldPath: fieldIndexPath(doc, nodeId, fieldPath) ?? fieldPath,
    }
    runtime.emit('richtext.activated', { ...field, layout, ...activated })
    return () => runtime.emit('richtext.deactivated', field)
  }, [runtime, doc, layout, activated, nodeId, fieldPath])
  const invalidate = useFrameChannel(
    'richtext.state',
    () => ({ state: toolState(editor, layout) }),
    activated,
  )
  useEffect(() => onToolStateChange(editor, invalidate), [editor, invalidate])
}
