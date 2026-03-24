'use client'

import { Atom, Component } from 'lucide-react'
import { memo, useCallback, useMemo } from 'react'
import { useShallow } from 'zustand/react/shallow'
import type { NodeData, PageDocument, SchemaRegistry } from '#cms'
import { Tree, type TreeDropEvent } from '#ui/tree'
import {
  createPageDocumentDataSource,
  type PageDocumentTreeNode,
} from '#ui/tree/adapters'
import { useEditorCanvasStore } from '../canvas'
import { getSelectionInfo } from '../selection'
import { useEditorStore } from '../store'

/** Default icon for slot nodes */
const slotIcon = <Atom />

/** Default fallback icon for unknown component types */
const defaultIcon = <Component />

interface DocumentTreeProps {
  doc: PageDocument<SchemaRegistry>
  /** The iframe ID this tree is associated with */
  iframeId: string
}

function getNodeLabel(node: NodeData, registry: SchemaRegistry) {
  if (node.type === '$slot') {
    return `Slot: "${node.slotName || 'slot'}"`
  }
  if (node.type === 'stack') {
    const direction = node.props?.['direction'] as string
    return direction === 'horizontal' ? 'Row' : 'Stack'
  }
  return registry[node.type]?.displayLabel || node.type
}

/**
 * Get the icon for a node from the schema registry.
 * Falls back to slot icon for $slot types, or default icon for unknown types.
 */
function getNodeIcon(node: NodeData, registry: SchemaRegistry) {
  if (node.type === '$slot') {
    return slotIcon
  }
  const schema = registry[node.type]
  return schema?.treeIcon ?? defaultIcon
}

export const DocumentTree = memo(function DocumentTree({
  doc,
  iframeId,
}: DocumentTreeProps) {
  const { selectedNodeId, hoveredNodeId, transformedElementRef, iframes } =
    useEditorStore(
      useShallow((s) => ({
        selectedNodeId: s.selectedNodeId,
        hoveredNodeId: s.hoveredNodeId,
        transformedElementRef: s.transformedElementRef,
        iframes: s.iframes,
      })),
    )
  const setSelected = useEditorStore((s) => s.setSelected)
  const setHovered = useEditorStore((s) => s.setHovered)
  const scrollToRect = useEditorCanvasStore((s) => s.scrollToRect)

  const dataSource = useMemo(() => createPageDocumentDataSource(doc), [doc])

  const getNodeLabelFromTreeNode = useCallback(
    (node: PageDocumentTreeNode) => getNodeLabel(node.data, doc.registry),
    [doc.registry],
  )

  const getNodeIconFromTreeNode = useCallback(
    (node: PageDocumentTreeNode) => getNodeIcon(node.data, doc.registry),
    [doc.registry],
  )

  const handleSelectChange = useCallback(
    (id: string | null) => {
      if (!id) {
        setSelected(null)
        return
      }

      if (!transformedElementRef) {
        setSelected({ iframeId, nodeId: id, rect: null })
        return
      }

      // Get full selection info with rect and parent
      const selectionInfo = getSelectionInfo(
        transformedElementRef,
        iframes,
        iframeId,
        id,
      )

      if (selectionInfo) {
        setSelected(selectionInfo)
        scrollToRect(selectionInfo.rect)
      } else {
        setSelected({ iframeId, nodeId: id, rect: null })
      }
    },
    [setSelected, iframes, iframeId, transformedElementRef, scrollToRect],
  )

  const handleHoverChange = useCallback(
    (id: string | null) => {
      if (!id) {
        setHovered(null)
        return
      }

      if (!transformedElementRef) {
        setHovered(null)
        return
      }

      // Get selection info to get the element and rect
      const info = getSelectionInfo(
        transformedElementRef,
        iframes,
        iframeId,
        id,
      )
      if (info) {
        setHovered({
          iframeId: info.iframeId,
          nodeId: info.nodeId,
          rect: info.rect,
          element: info.element,
        })
      } else {
        setHovered(null)
      }
    },
    [setHovered, iframes, iframeId, transformedElementRef],
  )

  const canDrag = useCallback((node: PageDocumentTreeNode) => {
    return node.data.type !== '$slot'
  }, [])

  const canDrop = useCallback(
    (
      targetNode: PageDocumentTreeNode,
      position: 'before' | 'after' | 'inside',
    ) => {
      const { type } = targetNode.data

      // Slots: only allow dropping inside, not before/after
      if (type === '$slot') {
        return position === 'inside'
      }

      // Non-slot nodes: only allow dropping inside if they have slots
      if (position === 'inside') {
        const schema = doc.registry[type]
        return Boolean(schema?.slots)
      }

      return true
    },
    [doc],
  )

  const resolveInsideTarget = useCallback(
    (targetId: string) => {
      const targetNode = doc.getNode(targetId)
      if (targetNode && targetNode.type !== '$slot') {
        const schema = doc.registry[targetNode.type]
        if (schema?.slots) {
          const firstSlot = Object.keys(schema.slots)[0]
          if (firstSlot) {
            return `${targetId}:${firstSlot}`
          }
        }
      }
      return targetId
    },
    [doc],
  )

  const handleDrop = useCallback(
    (event: TreeDropEvent) => {
      const { targetId, position } = event
      const finalTargetId =
        position === 'inside' ? resolveInsideTarget(targetId) : targetId

      if (event.kind === 'move') {
        doc.moveNodeRelativeTo(event.draggedId, finalTargetId, position)
      } else {
        doc.addNodeRelativeTo(finalTargetId, position, event.componentType)
      }
    },
    [doc, resolveInsideTarget],
  )

  return (
    <Tree
      dataSource={dataSource}
      getNodeLabel={getNodeLabelFromTreeNode}
      getNodeIcon={getNodeIconFromTreeNode}
      selectedId={selectedNodeId}
      onSelectChange={handleSelectChange}
      hoveredId={hoveredNodeId}
      onHoverChange={handleHoverChange}
      showSearch
      enableDragDrop
      canDrag={canDrag}
      canDrop={canDrop}
      onDrop={handleDrop}
    />
  )
})
