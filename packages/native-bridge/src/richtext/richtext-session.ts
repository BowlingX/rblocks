'use client'

import { useEffect, useMemo } from 'react'

import type { RichTextActivationChromeProps } from '@rblocks/core/cms'

import { fieldIndexPath } from '@rblocks/core/internal/editor/presence/remote-editing/field-dom-path.js'

import { useBridge, useFrameChannel } from '#bridge'

import { fieldAssets } from './asset-blocks.js'
import { useRichtext } from './richtext-context.js'
import { attachEditor } from './richtext-store.js'
import { onToolStateChange, toolLayout, toolState } from './tool-model.js'

/**
 * The session of the field being edited, while its editor is active: hands
 * the editor to the surface, says `richtext.activated` with the field's tools
 * and `richtext.deactivated` when it ends, both by the field's index path,
 * and reports `richtext.state` whenever the tools change.
 */
export function useRichtextSession({
  editor,
  doc,
  nodeId,
  fieldPath,
  singleBlock,
  features,
  assets,
}: RichTextActivationChromeProps) {
  const store = useRichtext()
  const { runtime } = useBridge()
  const layout = useMemo(
    () => toolLayout(editor, { singleBlock, features, assets }),
    [editor, singleBlock, features, assets],
  )
  const fieldAssetOptions = useMemo(
    () => fieldAssets({ singleBlock, assets }),
    [singleBlock, assets],
  )
  useEffect(
    () => attachEditor(store, { nodeId, fieldPath }, editor, fieldAssetOptions),
    [store, nodeId, fieldPath, editor, fieldAssetOptions],
  )
  const { announced } = fieldAssetOptions
  const activated = useMemo(
    () => ({
      state: toolState(editor, layout),
      ...(announced && { assets: announced }),
    }),
    [editor, layout, announced],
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
    { state: activated.state },
  )
  useEffect(() => onToolStateChange(editor, invalidate), [editor, invalidate])
}
