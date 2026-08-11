'use client'

import React, { type ReactNode, memo, useCallback } from 'react'

import { useIntl } from 'react-intl'
import { useShallow } from 'zustand/react/shallow'

import type { PageDocument, SchemaRegistry } from '#cms'

import {
  classifyDrag,
  createDragPreview,
  DRAG_TYPE_CREATE,
  DRAG_TYPE_MOVE,
  DRAG_TYPE_SYMBOL_REF,
  readMoveSourceId,
} from '#ui/dnd-constants'

import { useEditorStore, useEditorStoreApi } from '../editor-store-context.js'
import { useRichTextEditingStore } from '../richtext/richtext-store.js'
import { type EditorStoreApi } from '../store.js'
import { applyDrop } from './apply-drop.js'
import { messages } from './editor-drag-wrapper.lang.js'
import cssStyles from './editor-drag-wrapper.module.css'
import {
  resolveDragLabel,
  resolvePointDragSource,
  resolveToolbarDragSource,
} from './resolve-drag-source.js'
import { resolveDropTarget } from './resolve-drop-target.js'

interface EditorDragWrapperProps {
  children: ReactNode
  doc: PageDocument<SchemaRegistry>
}

function resolveDraggedElement(
  store: EditorStoreApi,
  draggedIframeId: string,
  draggedNodeId: string,
) {
  const state = store.getState()
  const cached = state.draggedElement
  if (cached?.isConnected) return cached
  const win =
    state.iframes.get(draggedIframeId)?.iframeRef.current?.contentWindow
  const el =
    win?.document.querySelector(`[data-node-id="${draggedNodeId}"]`) ?? null
  state.setDraggedElement(el)
  return el
}

function resolveDragStartSource(
  store: EditorStoreApi,
  doc: PageDocument<SchemaRegistry>,
  e: React.DragEvent,
) {
  const state = store.getState()
  const { transformedElementRef, iframes } = state
  if (!transformedElementRef) return null
  const isToolbarDrag = (e.target as HTMLElement).closest(
    '[data-toolbar-drag-handle]',
  )
  // rect stays undefined for toolbar drags, which keeps the current selection
  if (isToolbarDrag) {
    return resolveToolbarDragSource(iframes, {
      nodeId: state.selectedNodeId,
      iframeId: state.selectedIframeId,
    })
  }
  return resolvePointDragSource(
    transformedElementRef,
    iframes,
    e.clientX,
    e.clientY,
    doc.ydoc.guid,
  )
}

function applyDropFromEvent(
  store: EditorStoreApi,
  doc: PageDocument<SchemaRegistry>,
  e: React.DragEvent,
) {
  const state = store.getState()
  const { dropTarget: target } = state
  if (!target) return
  try {
    applyDrop(doc, target, {
      componentType: e.dataTransfer.getData(DRAG_TYPE_CREATE),
      symbolRefId: e.dataTransfer.getData(DRAG_TYPE_SYMBOL_REF),
      symbolName: state.draggedSymbol?.name,
      draggedNodeId: readMoveSourceId(e.dataTransfer, state.draggedNodeId),
    })
  } catch (error) {
    console.error('invariant: drop passed validation but mutation threw', error)
  }
}

function useDragStateSetters() {
  return useEditorStore(
    useShallow((s) => ({
      setDragState: s.setDragState,
      setDragPreviewElement: s.setDragPreviewElement,
      setSelected: s.setSelected,
    })),
  )
}

function useDragStartHandler(doc: PageDocument<SchemaRegistry>) {
  const intl = useIntl()
  const store = useEditorStoreApi()
  const transformedElementRef = useEditorStore((s) => s.transformedElementRef)
  const { setDragState, setDragPreviewElement, setSelected } =
    useDragStateSetters()
  const setHovered = useEditorStore((s) => s.setHovered)
  const isEditingRichText = useRichTextEditingStore((s) => s.isEditing)

  return useCallback(
    (e: React.DragEvent) => {
      if (!transformedElementRef || isEditingRichText) {
        return
      }

      const source = resolveDragStartSource(store, doc, e)
      if (!source) {
        e.preventDefault()
        return
      }

      const preview = createDragPreview(
        resolveDragLabel(doc, source, intl.formatMessage(messages.symbol)),
      )

      e.dataTransfer.setDragImage(preview, 0, 0)
      e.dataTransfer.effectAllowed = 'move'
      e.dataTransfer.setData('text/plain', source.nodeId)
      e.dataTransfer.setData(DRAG_TYPE_MOVE, source.nodeId)

      setDragPreviewElement(preview)
      setDragState(true, source.iframeId, source.nodeId, source.element)
      setHovered(null)

      if (source.rect) {
        setSelected({
          iframeId: source.iframeId,
          nodeId: source.nodeId,
          rect: source.rect,
          isSymbol: false,
        })
      }
    },
    [
      transformedElementRef,
      doc,
      store,
      setDragPreviewElement,
      setDragState,
      setSelected,
      setHovered,
      isEditingRichText,
      intl,
    ],
  )
}

function useDragHandlers(doc: PageDocument<SchemaRegistry>) {
  const store = useEditorStoreApi()
  const {
    transformedElementRef,
    iframes,
    isDragging,
    draggedNodeId,
    draggedIframeId,
    draggedComponentType,
    draggedSymbol,
  } = useEditorStore(
    useShallow((s) => ({
      transformedElementRef: s.transformedElementRef,
      iframes: s.iframes,
      isDragging: s.isDragging,
      draggedNodeId: s.draggedNodeId,
      draggedIframeId: s.draggedIframeId,
      draggedComponentType: s.draggedComponentType,
      draggedSymbol: s.draggedSymbol,
    })),
  )

  const setDropTarget = useEditorStore((s) => s.setDropTarget)
  const { setDragState, setDragPreviewElement, setSelected } =
    useDragStateSetters()

  const handleDragStart = useDragStartHandler(doc)

  const handleDragOver = useCallback(
    (e: React.DragEvent) => {
      const source = classifyDrag(e.dataTransfer.types, isDragging)
      if (source === 'none') return

      e.preventDefault()
      const isCreate = source === 'create' || source === 'symbolCreate'
      e.dataTransfer.dropEffect = isCreate ? 'copy' : 'move'

      setDropTarget(
        resolveDropTarget({
          source,
          transformedElementRef,
          iframes,
          clientX: e.clientX,
          clientY: e.clientY,
          doc,
          draggedNodeId,
          draggedIframeId,
          draggedComponentType,
          draggedSymbol,
          getDraggedElement: (iframeId, nodeId) =>
            resolveDraggedElement(store, iframeId, nodeId),
        }),
      )
    },
    [
      isDragging,
      transformedElementRef,
      iframes,
      draggedIframeId,
      draggedNodeId,
      draggedComponentType,
      draggedSymbol,
      setDropTarget,
      doc,
      store,
    ],
  )

  const handleDragLeave = useCallback(
    (e: React.DragEvent) => {
      const relatedTarget = e.relatedTarget as Node | null
      const wrapper = e.currentTarget as HTMLElement
      if (!wrapper.contains(relatedTarget)) {
        setDropTarget(null)
      }
    },
    [setDropTarget],
  )

  const endDrag = useCallback(() => {
    const dragPreview = store.getState().dragPreviewElement
    if (dragPreview) {
      dragPreview.remove()
      setDragPreviewElement(null)
    }

    setDragState(false, null, null)
    setDropTarget(null)
    setSelected(null)
  }, [store, setDragPreviewElement, setDragState, setDropTarget, setSelected])

  const handleDragEnd = useCallback(
    (e: React.DragEvent) => {
      if (!isDragging) return
      e.preventDefault()
      endDrag()
    },
    [isDragging, endDrag],
  )

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      applyDropFromEvent(store, doc, e)
      endDrag()
    },
    [doc, store, endDrag],
  )

  return {
    handleDragStart,
    handleDragOver,
    handleDragLeave,
    handleDragEnd,
    handleDrop,
  }
}

/**
 * Wrapper that provides a stable draggable container for the entire editor.
 * Handles drag operations from both the canvas and toolbar buttons.
 */
export const EditorDragWrapper = memo(function EditorDragWrapper({
  children,
  doc,
}: EditorDragWrapperProps) {
  const {
    handleDragStart,
    handleDragOver,
    handleDragLeave,
    handleDragEnd,
    handleDrop,
  } = useDragHandlers(doc)

  return (
    <div
      role="application"
      className={cssStyles['root']}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDragEnd={handleDragEnd}
      onDrop={handleDrop}
    >
      {children}
    </div>
  )
})
