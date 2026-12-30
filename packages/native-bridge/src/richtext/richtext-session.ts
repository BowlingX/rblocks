'use client'

import { useEffect, useMemo } from 'react'

import { insertableBlocks } from '@rblocks/core/internal/tiptap/blocks/index.js'

import type { RichtextField } from '#protocol'

import { useBridge, useFrameChannel } from '#bridge'

import type { ActiveEditor, FieldEditor } from './richtext-store.js'

import { fieldAssets } from './asset-blocks.js'
import { cellColorsOf } from './block-inserts.js'
import styles from './richtext.module.css'
import {
  onToolStateChange,
  type ToolField,
  toolLayout,
  toolState,
} from './tool-model.js'

/** Hands the surface an editor with its field; returns the release. */
export type AttachEditor = (attached: ActiveEditor) => () => void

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
  tables,
}: FieldSessionProps) {
  const { runtime } = useBridge()
  const options = useMemo<ToolField>(
    () => ({ singleBlock, features, assets, tables }),
    [singleBlock, features, assets, tables],
  )
  const layout = useMemo(() => toolLayout(editor, options), [editor, options])
  // Tiptap destroys and replaces an editor that mounts later than a tick after its render.
  useEffect(() => {
    if (editor.isDestroyed) return
    return attach({ editor, field: options })
  }, [attach, editor, options])
  useEffect(() => {
    if (editor.isDestroyed) return
    const { nativeSelection = '' } = styles
    const { classList } = editor.view.dom
    classList.add(nativeSelection)
    return () => classList.remove(nativeSelection)
  }, [editor])
  const state = useMemo(() => toolState(editor, layout), [editor, layout])
  useEffect(() => {
    if (editor.isDestroyed) return
    const announced = fieldAssets(options)
    runtime.emit('richtext.activated', {
      field,
      layout,
      state,
      inserts: insertableBlocks(options),
      cellColors: cellColorsOf(editor, options),
      ...(announced && { assets: announced }),
    })
    return () => runtime.emit('richtext.deactivated', { field })
  }, [runtime, editor, field, layout, state, options])
  const invalidate = useFrameChannel(
    'richtext.state',
    () => ({ state: toolState(editor, layout) }),
    { sent: { state } },
  )
  useEffect(() => onToolStateChange(editor, invalidate), [editor, invalidate])
  return null
}
