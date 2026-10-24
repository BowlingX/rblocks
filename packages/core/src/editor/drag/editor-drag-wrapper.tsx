'use client'

import React, { type ReactNode, memo, useCallback } from 'react'

import { pick } from 'es-toolkit'
import { useIntl } from 'react-intl'
import { useShallow } from 'zustand/react/shallow'

import type { PageDocument, SchemaRegistry } from '#cms'

import {
  classifyDrag,
  isCreateSource,
  DRAG_TYPE_CREATE,
  DRAG_TYPE_MOVE,
  DRAG_TYPE_SYMBOL_REF,
  readMoveSourceId,
  useLabelDragImage,
} from '#ui/dnd-constants'
import { attributeSelector } from '#utils/attribute-selector'

import { useEditorStore, useEditorStoreApi } from '../editor-store-context.js'
import { useRichTextEditingStore } from '../richtext/richtext-store-context.js'
import { type EditorStore, type EditorStoreApi } from '../store.js'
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
    win?.document.querySelector(
      attributeSelector('data-node-id', draggedNodeId),
    ) ?? null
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
    return resolveToolbarDragSource(doc, iframes, {
      nodeId: state.selectedNodeId,
      iframeId: state.selectedIframeId,
    })
  }
  return resolvePointDragSource(
    doc,
    transformedElementRef,
    iframes,
    e.clientX,
    e.clientY,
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

function useDragStartHandler(doc: PageDocument<SchemaRegistry>) {
  const intl = useIntl()
  const store = useEditorStoreApi()
  const transformedElementRef = useEditorStore((s) => s.transformedElementRef)
  const isEditingRichText = useRichTextEditingStore((s) => s.isEditing)
  const setLabelDragImage = useLabelDragImage()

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

      setLabelDragImage(
        e.dataTransfer,
        resolveDragLabel(doc, source, intl.formatMessage(messages.symbol)),
      )
      e.dataTransfer.effectAllowed = 'move'
      e.dataTransfer.setData('text/plain', source.nodeId)
      e.dataTransfer.setData(DRAG_TYPE_MOVE, source.nodeId)

      const { setDragState, setSelected, setHovered } = store.getState()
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
      isEditingRichText,
      intl,
      setLabelDragImage,
    ],
  )
}

const DROP_STATE_KEYS = [
  'transformedElementRef',
  'iframes',
  'draggedNodeId',
  'draggedIframeId',
  'draggedComponentType',
  'draggedSymbol',
] as const

function useDragOverHandler(
  doc: PageDocument<SchemaRegistry>,
  isDragging: boolean,
  setDropTarget: EditorStore['setDropTarget'],
) {
  const store = useEditorStoreApi()
  const dropState = useEditorStore(useShallow((s) => pick(s, DROP_STATE_KEYS)))

  return useCallback(
    (e: React.DragEvent) => {
      const source = classifyDrag(e.dataTransfer.types, isDragging)
      if (source === 'none') return

      e.preventDefault()
      const target = resolveDropTarget({
        ...dropState,
        source,
        clientX: e.clientX,
        clientY: e.clientY,
        doc,
        getDraggedElement: (iframeId, nodeId) =>
          resolveDraggedElement(store, iframeId, nodeId),
      })
      const isCreate = isCreateSource(source)
      e.dataTransfer.dropEffect = isCreate ? (target ? 'copy' : 'none') : 'move'
      setDropTarget(target)
    },
    [isDragging, dropState, setDropTarget, doc, store],
  )
}

function endDrag(store: EditorStoreApi) {
  const state = store.getState()
  state.setDragState(false, null, null)
  state.setDropTarget(null)
  state.setSelected(null)
}

function useDragHandlers(doc: PageDocument<SchemaRegistry>) {
  const store = useEditorStoreApi()
  const isDragging = useEditorStore((s) => s.isDragging)
  const setDropTarget = useEditorStore((s) => s.setDropTarget)
  const onDragStart = useDragStartHandler(doc)
  const onDragOver = useDragOverHandler(doc, isDragging, setDropTarget)

  const onDragLeave = useCallback(
    (e: React.DragEvent) => {
      const relatedTarget = e.relatedTarget as Node | null
      const wrapper = e.currentTarget as HTMLElement
      if (!wrapper.contains(relatedTarget)) {
        setDropTarget(null)
      }
    },
    [setDropTarget],
  )

  const onDragEnd = useCallback(
    (e: React.DragEvent) => {
      if (!isDragging) return
      e.preventDefault()
      endDrag(store)
    },
    [isDragging, store],
  )

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      if (classifyDrag(e.dataTransfer.types, isDragging) === 'none') return
      e.preventDefault()
      applyDropFromEvent(store, doc, e)
      endDrag(store)
    },
    [doc, store, isDragging],
  )

  return { onDragStart, onDragOver, onDragLeave, onDragEnd, onDrop }
}

/**
 * Wrapper that provides a stable draggable container for the entire editor.
 * Handles drag operations from both the canvas and toolbar buttons.
 */
export const EditorDragWrapper = memo(function EditorDragWrapper({
  children,
  doc,
}: EditorDragWrapperProps) {
  const dragHandlers = useDragHandlers(doc)

  return (
    <div role="application" className={cssStyles['root']} {...dragHandlers}>
      {children}
    </div>
  )
})
