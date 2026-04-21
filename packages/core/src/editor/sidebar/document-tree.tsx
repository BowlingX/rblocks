'use client'

import { memo, useCallback, useMemo } from 'react'

import { Atom, Component, Ellipsis } from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'

import {
  NODE_TYPE_SLOT,
  NODE_TYPE_SYMBOL_REF,
  type NodeData,
  type PageDocument,
  type SchemaRegistry,
} from '#cms'
import { useEditorCanvasStore } from '#editor/canvas'
import { NodeActionsMenuItems } from '#editor/node-actions'
import { IconButton } from '#ui/icon-button'
import { Menu } from '#ui/menu'
import { Tree, type TreeDropEvent } from '#ui/tree'
import {
  type PageDocumentTreeNode,
  createPageDocumentDataSource,
} from '#ui/tree/adapters'

import { getSelectionInfo } from '../selection.js'
import { useEditorStore } from '../store.js'

/** Default icon for slot nodes */
const slotIcon = <Atom />

/** Default fallback icon for unknown component types */
const defaultIcon = <Component />

interface DocumentTreeProps {
  doc: PageDocument<SchemaRegistry>
  /** The iframe ID this tree is associated with */
  iframeId: string
}

function getNodeLabel(
  nodeId: string,
  node: NodeData,
  registry: SchemaRegistry,
  doc: PageDocument<SchemaRegistry>,
) {
  if (node.type === NODE_TYPE_SLOT) {
    return `Slot: "${node.slotName || 'slot'}"`
  }

  const nodeName = doc.getNodeName(nodeId)
  if (nodeName) return nodeName

  if (node.type === NODE_TYPE_SYMBOL_REF) {
    const symbolId = doc.getSymbolRefId(nodeId)
    if (symbolId) {
      return doc.getSymbolName(symbolId) ?? 'Symbol'
    }
    return 'Symbol'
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
  if (node.type === NODE_TYPE_SLOT) {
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
    (node: PageDocumentTreeNode) =>
      getNodeLabel(node.id, node.data, doc.registry, doc),
    [doc],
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
        setSelected({ iframeId, nodeId: id, rect: null, isSymbol: false })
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
        setSelected({ iframeId, nodeId: id, rect: null, isSymbol: false })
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
          isSymbol: info.isSymbol,
        })
      } else {
        setHovered(null)
      }
    },
    [setHovered, iframes, iframeId, transformedElementRef],
  )

  const canDrag = useCallback((node: PageDocumentTreeNode) => {
    return node.data.type !== NODE_TYPE_SLOT
  }, [])

  const canDrop = useCallback(
    (
      targetNode: PageDocumentTreeNode,
      position: 'before' | 'after' | 'inside',
    ) => {
      const { type } = targetNode.data

      // Slots: only allow dropping inside, not before/after
      if (type === NODE_TYPE_SLOT) {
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
      if (targetNode && targetNode.type !== NODE_TYPE_SLOT) {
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

  const renderNodeActions = useCallback(
    (nodeId: string) => {
      const node = doc.getNode(nodeId)
      if (!node || node.type === NODE_TYPE_SLOT) return null

      return (
        <Menu.Root>
          <Menu.Trigger
            render={
              <IconButton variant="ghost" size="sm" aria-label="Node actions" />
            }
          >
            <Ellipsis size={14} />
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <NodeActionsMenuItems doc={doc} nodeId={nodeId} />
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      )
    },
    [doc],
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
      renderNodeActions={renderNodeActions}
    />
  )
})
