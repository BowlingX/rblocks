'use client'

import { useCallback, useMemo } from 'react'

import type {
  RichTextActivationChromeProps,
  RichTextActivationFieldProps,
  RichTextActivationState,
} from '@rblocks/core/cms'

import { useIframeId } from '@rblocks/core/frame'
import { useStore } from 'zustand'

import { useBridge } from '#bridge'

import { useRichtext } from './richtext-context.js'
import { useRichtextSession } from './richtext-session.js'
import {
  deactivate,
  type RichtextState,
  samePlacement,
} from './richtext-store.js'

const INACTIVE: RichTextActivationState = { active: false }

const FULL_SCREEN: RichTextActivationState = {
  active: true,
  focusOnMount: true,
}

function useTargetOf(
  frameId: string | null,
  { nodeId, fieldPath }: RichTextActivationFieldProps,
) {
  const select = useCallback(
    ({ target }: RichtextState) =>
      samePlacement(target, { frameId, nodeId, fieldPath }) ? target : null,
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

/** The one field of the full screen editor, active and focused at its end while editing is on. */
export function FullScreenField({ children }: RichTextActivationFieldProps) {
  const { readOnly } = useBridge().configure
  return <>{children(readOnly ? INACTIVE : FULL_SCREEN)}</>
}

/** Runs the session of the active field. */
export function RichtextChrome({
  editor,
  nodeId,
  fieldPath,
  singleBlock,
  features,
  assets,
}: RichTextActivationChromeProps) {
  useRichtextSession(
    editor,
    { nodeId, fieldPath },
    { singleBlock, features, assets },
  )
  return null
}
