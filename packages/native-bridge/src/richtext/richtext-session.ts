'use client'

import { useEffect, useMemo } from 'react'

import type { RichtextField } from '#protocol'

import { useBridge, useFrameChannel } from '#bridge'

import type { FieldAssets, FieldEditor } from './richtext-store.js'

import { fieldAssets } from './asset-blocks.js'
import {
  onToolStateChange,
  type ToolField,
  toolLayout,
  toolState,
} from './tool-model.js'

/** Hands the surface an editor and its asset options; returns the release. */
export type AttachEditor = (
  editor: FieldEditor,
  assets: FieldAssets,
) => () => void

/** A field's editor while it is edited, with what its tools adapt to. */
interface FieldSessionProps extends ToolField {
  editor: FieldEditor
  /** The field as `richtext.activated` and `richtext.deactivated` name it; a new one says both again. */
  field: RichtextField
  attach: AttachEditor
}

/**
 * The session of the field being edited, rendered while its editor is active:
 * hands the editor to the surface, says `richtext.activated` with the field's
 * tools and `richtext.deactivated` when it ends, and reports `richtext.state`
 * whenever the tools change.
 */
export function FieldSession({
  editor,
  field,
  attach,
  singleBlock,
  features,
  assets,
}: FieldSessionProps) {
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
    () => attach(editor, fieldAssetOptions),
    [attach, editor, fieldAssetOptions],
  )
  const { announced } = fieldAssetOptions
  const state = useMemo(() => toolState(editor, layout), [editor, layout])
  useEffect(() => {
    runtime.emit('richtext.activated', {
      field,
      layout,
      state,
      ...(announced && { assets: announced }),
    })
    return () => runtime.emit('richtext.deactivated', { field })
  }, [runtime, field, layout, state, announced])
  const invalidate = useFrameChannel(
    'richtext.state',
    () => ({ state: toolState(editor, layout) }),
    { sent: { state } },
  )
  useEffect(() => onToolStateChange(editor, invalidate), [editor, invalidate])
  return null
}
