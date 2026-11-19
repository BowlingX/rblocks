'use client'

import type React from 'react'
import { memo, useCallback, useEffect } from 'react'

import { cx } from 'cva'
import { useShallow } from 'zustand/react/shallow'

import type { PageDocument, SchemaRegistry } from '#cms'

import type { RichTextEditingStoreApi } from '../richtext/richtext-store.js'
import type { EditorStoreApi } from '../store.js'

import { useDocumentNavigation } from '../document-navigation.js'
import { useEditorStore, useEditorStoreApi } from '../editor-store-context.js'
import {
  useRichTextEditingStore,
  useRichTextEditingStoreApi,
} from '../richtext/richtext-store-context.js'
import { getElementAtPoint } from '../utils.js'
import { editAtPoint, selectAtPoint } from './canvas-click.js'
import cssStyles from './editor-event-layer.module.css'
import { useOverlayRecalculation } from './use-overlay-recalculation.js'

interface EditorEventLayerProps {
  doc?: PageDocument<SchemaRegistry> | null
}

function useWindowPointerTracking(store: EditorStoreApi) {
  useEffect(() => {
    const controller = new AbortController()
    const track = (e: PointerEvent | DragEvent) => {
      store.getState().setLastPointerPosition({ x: e.clientX, y: e.clientY })
    }
    window.addEventListener('pointermove', track, { signal: controller.signal })
    window.addEventListener('dragover', track, { signal: controller.signal })
    return () => controller.abort()
  }, [store])
}

function useWindowClickHandlers(
  doc: PageDocument<SchemaRegistry> | null | undefined,
  store: EditorStoreApi,
  richTextStore: RichTextEditingStoreApi,
) {
  const navigation = useDocumentNavigation()

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    const docId = doc?.ydoc.guid
    window.addEventListener(
      'click',
      (e) => selectAtPoint(store.getState(), e, docId),
      { signal },
    )
    window.addEventListener(
      'dblclick',
      (e) =>
        editAtPoint(
          store.getState(),
          richTextStore.getState(),
          doc,
          navigation,
          e,
        ),
      { signal },
    )
    return () => controller.abort()
  }, [doc, navigation, richTextStore, store])
}

/** Touch has no hover, so a tap must not flash a hover outline. */
function hovers(e: React.PointerEvent) {
  return e.pointerType !== 'touch'
}

function useLayerPointerHandlers(
  doc: PageDocument<SchemaRegistry> | null | undefined,
  isDragging: boolean,
  store: EditorStoreApi,
  richTextStore: RichTextEditingStoreApi,
) {
  const { recalculateHoverAtPoint } = useOverlayRecalculation(doc)

  const onPointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!isDragging && hovers(e))
        recalculateHoverAtPoint(e.clientX, e.clientY)
    },
    [isDragging, recalculateHoverAtPoint],
  )

  const onPointerDown = useCallback(
    (e: React.PointerEvent) => {
      const state = store.getState()
      if (state.isCanvasTransforming || !hovers(e)) return
      const result = getElementAtPoint(
        state,
        e.clientX,
        e.clientY,
        doc?.ydoc.guid,
      )
      if (result) state.setHovered(result)
    },
    [doc, store],
  )

  const onPointerLeave = useCallback(() => {
    if (isDragging) return
    store.getState().setHovered(null)
    richTextStore.getState().setRichTextHovered(null)
  }, [isDragging, richTextStore, store])

  return { onPointerMove, onPointerDown, onPointerLeave }
}

export const EditorEventLayer = memo(function EditorEventLayer({
  doc,
}: EditorEventLayerProps) {
  const { isDragging, hoveredNodeId } = useEditorStore(
    useShallow((s) => ({
      isDragging: s.isDragging,
      hoveredNodeId: s.hoveredNodeId,
    })),
  )
  const store = useEditorStoreApi()
  const richTextStore = useRichTextEditingStoreApi()
  const isEditingRichText = useRichTextEditingStore((s) => s.isEditing)
  const isRichTextHovered = useRichTextEditingStore((s) =>
    Boolean(s.hoveredRichText?.rect),
  )

  const { onPointerMove, onPointerDown, onPointerLeave } =
    useLayerPointerHandlers(doc, isDragging, store, richTextStore)
  useWindowPointerTracking(store)
  useWindowClickHandlers(doc, store, richTextStore)

  return (
    <div
      className={cx(
        cssStyles['root'],
        isEditingRichText && cssStyles['rootEditing'],
        isRichTextHovered && cssStyles['rootRichTextHovered'],
        !isRichTextHovered && isDragging && cssStyles['rootDragging'],
        !isRichTextHovered &&
          !isDragging &&
          hoveredNodeId &&
          cssStyles['rootGrab'],
      )}
      draggable={!isEditingRichText}
      onPointerMove={onPointerMove}
      onPointerDown={onPointerDown}
      onPointerLeave={onPointerLeave}
    />
  )
})
