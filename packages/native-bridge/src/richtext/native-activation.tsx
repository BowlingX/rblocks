'use client'

import { useCallback, useMemo } from 'react'

import type {
  RichTextActivationChromeProps,
  RichTextActivationFieldProps,
  RichTextActivationState,
} from '@rblocks/core/cms'

import { useIframeId } from '@rblocks/core/frame'
import { fieldIndexPath } from '@rblocks/core/internal/editor/presence/remote-editing/field-dom-path.js'
import { useStore } from 'zustand'

import type { RichtextField } from '#protocol'

import { useRichtext } from './richtext-context.js'
import { FieldSession } from './richtext-session.js'
import {
  attachEditor,
  deactivate,
  type FieldAssets,
  type FieldEditor,
  type RichtextState,
  samePlacement,
} from './richtext-store.js'

const INACTIVE: RichTextActivationState = { active: false }

function useTargetOf(
  frameId: string | null,
  { nodeId, fieldPath }: RichTextActivationFieldProps,
) {
  const select = useCallback(
    ({ target }: RichtextState) =>
      frameId !== null && samePlacement(target, { frameId, nodeId, fieldPath })
        ? target
        : null,
    [frameId, nodeId, fieldPath],
  )
  return useStore(useRichtext(), select)
}

/** A canvas field, edited in place while the surface's richtext target names it in its frame; Escape ends editing. */
export function CanvasField(props: RichTextActivationFieldProps) {
  const store = useRichtext()
  const target = useTargetOf(useIframeId(), props)
  const onExit = useCallback(() => deactivate(store), [store])
  const state = useMemo(
    () =>
      target
        ? { active: true, initialSelection: target.initialSelection, onExit }
        : INACTIVE,
    [target, onExit],
  )
  return <>{props.children(state)}</>
}

/** Runs the session of the active field, which native names by its index path. */
export function RichtextChrome({
  editor,
  doc,
  nodeId,
  fieldPath,
  singleBlock,
  features,
  assets,
}: RichTextActivationChromeProps) {
  const store = useRichtext()
  const field = useMemo<RichtextField>(
    () => ({
      kind: 'document',
      target: { kind: 'node', nodeId },
      fieldPath: fieldIndexPath(doc, nodeId, fieldPath) ?? fieldPath,
    }),
    [doc, nodeId, fieldPath],
  )
  const attach = useCallback(
    (attached: FieldEditor, options: FieldAssets) =>
      attachEditor(store, { nodeId, fieldPath }, attached, options),
    [store, nodeId, fieldPath],
  )
  return (
    <FieldSession
      editor={editor}
      field={field}
      attach={attach}
      singleBlock={singleBlock}
      features={features}
      assets={assets}
    />
  )
}
