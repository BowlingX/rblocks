'use client'

import React, { type ReactNode, memo, useCallback } from 'react'

import { useIntl } from 'react-intl'
import { useShallow } from 'zustand/react/shallow'

import {
  NODE_TYPE_SYMBOL_REF,
  type PageDocument,
  type SchemaRegistry,
} from '#cms'
import {
  classifyDrag,
  createDragPreview,
  DRAG_TYPE_CREATE,
  DRAG_TYPE_MOVE,
  DRAG_TYPE_SYMBOL_REF,
  readMoveSourceId,
} from '#ui/dnd-constants'

import { useRichTextEditingStore } from '../richtext/richtext-store.js'
import {
  type OverlayRect,
  type RegisteredIframe,
  useEditorStore,
} from '../store.js'
import {
  getDropInfo,
  getElementAtPoint,
  getEmptyRootDropAtPoint,
} from '../utils.js'
import { messages } from './editor-drag-wrapper.lang.js'
import cssStyles from './editor-drag-wrapper.module.css'

interface EditorDragWrapperProps {
  children: ReactNode
  doc: PageDocument<SchemaRegistry>
}

function resolveDraggedElement(
  iframes: Map<string, RegisteredIframe>,
  draggedIframeId: string,
  draggedNodeId: string,
) {
  const state = useEditorStore.getState()
  const cached = state.draggedElement
  if (cached?.isConnected) return cached
  const win = iframes.get(draggedIframeId)?.iframeRef.current?.contentWindow
  const el =
    win?.document.querySelector(`[data-node-id="${draggedNodeId}"]`) ?? null
  state.setDraggedElement(el)
  return el
}

/**
 * Wrapper that provides a stable draggable container for the entire editor.
 * Handles drag operations from both the canvas and toolbar buttons.
 */
export const EditorDragWrapper = memo(function EditorDragWrapper({
  children,
  doc,
}: EditorDragWrapperProps) {
  const intl = useIntl()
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
  const setDragState = useEditorStore((s) => s.setDragState)
  const setDragPreviewElement = useEditorStore((s) => s.setDragPreviewElement)
  const setSelected = useEditorStore((s) => s.setSelected)
  const setHovered = useEditorStore((s) => s.setHovered)
  const isEditingRichText = useRichTextEditingStore((s) => s.isEditing)

  const handleDragStart = useCallback(
    (e: React.DragEvent) => {
      // Note: We don't want to allow dragging when rich text editing is active
      if (!transformedElementRef || isEditingRichText) {
        return
      }

      const target = e.target as HTMLElement
      const isToolbarDrag = target.closest('[data-toolbar-drag-handle]')

      let iframeId: string
      let nodeId: string
      let nodeType: string
      let rect: DOMRect | OverlayRect | undefined
      let draggedEl: Element

      if (isToolbarDrag) {
        const selectedNodeId = useEditorStore.getState().selectedNodeId
        const selectedIframeId = useEditorStore.getState().selectedIframeId

        if (!selectedNodeId || !selectedIframeId) {
          e.preventDefault()
          return
        }

        const iframe = iframes.get(selectedIframeId)
        const foundElement =
          iframe?.iframeRef.current?.contentWindow?.document.querySelector<HTMLElement>(
            `[data-node-id="${selectedNodeId}"]`,
          )

        if (!foundElement) {
          e.preventDefault()
          return
        }

        const foundType = foundElement.dataset['type']
        if (!foundType) {
          e.preventDefault()
          return
        }

        iframeId = selectedIframeId
        nodeId = selectedNodeId
        nodeType = foundType
        draggedEl = foundElement
        // rect is undefined for toolbar drag, will update selection state
      } else {
        const result = getElementAtPoint(
          transformedElementRef,
          iframes,
          e.clientX,
          e.clientY,
          doc.ydoc.guid,
        )

        if (!result) {
          e.preventDefault()
          return
        }

        // FIXME: Replace with reading data from schema
        const resultType = result.element.dataset['type']
        if (!resultType) {
          e.preventDefault()
          return
        }

        iframeId = result.iframeId
        nodeId = result.nodeId
        nodeType = resultType
        rect = result.rect
        draggedEl = result.element
      }

      const nodeName = doc.getNodeName(nodeId)
      let label = nodeName ?? doc.registry[nodeType]?.displayLabel ?? nodeType
      if (!nodeName && nodeType === NODE_TYPE_SYMBOL_REF) {
        const symbolId = doc.getSymbolRefId(nodeId)
        if (symbolId) {
          label =
            doc.getSymbolName(symbolId) ?? intl.formatMessage(messages.symbol)
        }
      }

      const preview = createDragPreview(label)

      e.dataTransfer.setDragImage(preview, 0, 0)
      e.dataTransfer.effectAllowed = 'move'
      e.dataTransfer.setData('text/plain', nodeId)
      e.dataTransfer.setData(DRAG_TYPE_MOVE, nodeId)

      setDragPreviewElement(preview)
      setDragState(true, iframeId, nodeId, draggedEl)
      setHovered(null)

      if (rect) {
        setSelected({ iframeId, nodeId, rect, isSymbol: false })
      }
    },
    [
      transformedElementRef,
      iframes,
      doc,
      setDragPreviewElement,
      setDragState,
      setSelected,
      setHovered,
      isEditingRichText,
      intl,
    ],
  )

  const handleDragOver = useCallback(
    (e: React.DragEvent) => {
      const source = classifyDrag(e.dataTransfer.types, isDragging)
      if (source === 'none') return

      e.preventDefault()
      const isCreate = source === 'create' || source === 'symbolCreate'
      e.dataTransfer.dropEffect = isCreate ? 'copy' : 'move'

      if (
        source === 'symbolCreate' &&
        draggedSymbol?.symbolId === doc.documentId
      ) {
        setDropTarget(null)
        return
      }

      if (!transformedElementRef) {
        setDropTarget(null)
        return
      }

      if (source === 'internal' && !draggedIframeId) {
        setDropTarget(null)
        return
      }

      if (isCreate) {
        const emptyRoot = getEmptyRootDropAtPoint(
          transformedElementRef,
          iframes,
          e.clientX,
          e.clientY,
        )
        if (emptyRoot) {
          setDropTarget({
            iframeId: emptyRoot.iframeId,
            nodeId: 'root',
            position: 'inside',
            direction: 'vertical',
            rect: emptyRoot.rect,
            slotName: null,
          })
          return
        }
      }

      const result = getElementAtPoint(
        transformedElementRef,
        iframes,
        e.clientX,
        e.clientY,
        doc.ydoc.guid,
      )

      if (
        !result ||
        (source === 'internal' && result.nodeId === draggedNodeId)
      ) {
        setDropTarget(null)
        return
      }

      if (source === 'internal' && draggedIframeId && draggedNodeId) {
        const draggedEl = resolveDraggedElement(
          iframes,
          draggedIframeId,
          draggedNodeId,
        )
        if (draggedEl?.contains(result.element)) {
          setDropTarget(null)
          return
        }
      }

      // FIXME: Replace with schema check
      const acceptsChildren =
        result.element.dataset['acceptsChildren'] === 'true'
      const { position, direction } = getDropInfo(
        e.clientX,
        e.clientY,
        result.element,
        result.rect,
        acceptsChildren,
      )

      let targetNodeId = result.nodeId
      let slotName: string | undefined | null

      if (
        position === 'inside' &&
        result.slotElement &&
        result.slotOwnerNodeId
      ) {
        targetNodeId = result.slotOwnerNodeId
        slotName = result.slotElement.dataset['slot'] ?? null
      }

      const draggedType =
        source === 'create'
          ? draggedComponentType
          : source === 'symbolCreate'
            ? NODE_TYPE_SYMBOL_REF
            : draggedNodeId
              ? doc.getNodeType(draggedNodeId)
              : null

      if (
        draggedType &&
        !doc.canDropType(
          draggedType,
          targetNodeId,
          position,
          slotName ?? undefined,
        )
      ) {
        setDropTarget(null)
        return
      }

      setDropTarget({
        iframeId: result.iframeId,
        nodeId: targetNodeId,
        position,
        direction,
        rect: result.rect,
        slotName,
      })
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
    const dragPreview = useEditorStore.getState().dragPreviewElement
    if (dragPreview) {
      dragPreview.remove()
      setDragPreviewElement(null)
    }

    setDragState(false, null, null)
    setDropTarget(null)
    setSelected(null)
  }, [setDragPreviewElement, setDragState, setDropTarget, setSelected])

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

      const state = useEditorStore.getState()
      const { dropTarget: target } = state

      const componentType = e.dataTransfer.getData(DRAG_TYPE_CREATE)
      const symbolRefId = e.dataTransfer.getData(DRAG_TYPE_SYMBOL_REF)
      const symbolName = state.draggedSymbol?.name
      const effectiveDraggedNodeId = readMoveSourceId(
        e.dataTransfer,
        state.draggedNodeId,
      )

      if (target) {
        try {
          if (componentType) {
            if (target.nodeId === 'root') {
              doc.addNode('root', componentType)
            } else {
              doc.addNodeRelativeTo(
                target.nodeId,
                target.position,
                componentType,
                undefined,
                target.slotName ?? undefined,
              )
            }
          } else if (symbolRefId) {
            if (target.nodeId === 'root') {
              doc.addSymbolRef('root', symbolRefId, symbolName)
            } else {
              doc.addSymbolRefRelativeTo(
                target.nodeId,
                target.position,
                symbolRefId,
                symbolName,
                target.slotName ?? undefined,
              )
            }
          } else if (effectiveDraggedNodeId) {
            doc.moveNodeRelativeTo(
              effectiveDraggedNodeId,
              target.nodeId,
              target.position,
              target.slotName ?? undefined,
            )
          }
        } catch (error) {
          console.error(
            'invariant: drop passed validation but mutation threw',
            error,
          )
        }
      }

      endDrag()
    },
    [doc, endDrag],
  )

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
