'use client'

import { memo, useCallback, useMemo } from 'react'

import { Atom, Component, Ellipsis } from 'lucide-react'
import { type IntlShape, useIntl } from 'react-intl'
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

import { useEditorFrames } from '../../editor-frames-context.js'
import {
  useEditorStore,
  useEditorStoreApi,
} from '../../editor-store-context.js'
import { getSelectionInfo } from '../../selection.js'
import { EmptyStructureDropZone } from './empty-structure-drop-zone.js'
import { messages } from './structure-tree.lang.js'

/** Default icon for slot nodes */
const slotIcon = <Atom />

/** Default fallback icon for unknown component types */
const defaultIcon = <Component />

interface StructureTreeProps {
  doc: PageDocument<SchemaRegistry>
}

function slotLabel(node: NodeData, intl: IntlShape) {
  return intl.formatMessage(messages.slotLabel, {
    name: node.slotName || 'slot',
  })
}

function symbolRefLabel(
  nodeId: string,
  doc: PageDocument<SchemaRegistry>,
  intl: IntlShape,
) {
  const symbolId = doc.getSymbolRefId(nodeId)
  if (!symbolId) return intl.formatMessage(messages.symbol)
  return doc.getSymbolName(symbolId) ?? intl.formatMessage(messages.symbol)
}

function fallbackLabel(node: NodeData, registry: SchemaRegistry) {
  return registry[node.type]?.displayLabel ?? node.type
}

function schemaSlots(doc: PageDocument<SchemaRegistry>, node: NodeData) {
  return doc.registry[node.type]?.slots ?? null
}

function firstSlotName(doc: PageDocument<SchemaRegistry>, nodeId: string) {
  const node = doc.getNode(nodeId)
  if (!node || node.type === NODE_TYPE_SLOT) return
  const slots = schemaSlots(doc, node)
  return slots ? Object.keys(slots)[0] : undefined
}

function typedLabel(
  nodeId: string,
  node: NodeData,
  registry: SchemaRegistry,
  doc: PageDocument<SchemaRegistry>,
  intl: IntlShape,
) {
  if (node.type === NODE_TYPE_SYMBOL_REF)
    return symbolRefLabel(nodeId, doc, intl)
  return fallbackLabel(node, registry)
}

function getNodeLabel(
  nodeId: string,
  node: NodeData,
  registry: SchemaRegistry,
  doc: PageDocument<SchemaRegistry>,
  intl: IntlShape,
) {
  if (node.type === NODE_TYPE_SLOT) return slotLabel(node, intl)
  return (
    doc.getNodeName(nodeId) ?? typedLabel(nodeId, node, registry, doc, intl)
  )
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

export const StructureTree = memo(function StructureTree({
  doc,
}: StructureTreeProps) {
  const intl = useIntl()
  const iframeId = useEditorFrames().primary
  const { selectedNodeId, hoveredNodeId, transformedElementRef, iframes } =
    useEditorStore(
      useShallow((s) => ({
        selectedNodeId: s.selectedNodeId,
        hoveredNodeId: s.hoveredNodeId,
        transformedElementRef: s.transformedElementRef,
        iframes: s.iframes,
      })),
    )
  const store = useEditorStoreApi()
  const setSelected = useEditorStore((s) => s.setSelected)
  const setHovered = useEditorStore((s) => s.setHovered)
  const setDragState = useEditorStore((s) => s.setDragState)
  const scrollToRect = useEditorCanvasStore((s) => s.scrollToRect)

  const dataSource = useMemo(() => createPageDocumentDataSource(doc), [doc])

  const getNodeLabelFromTreeNode = useCallback(
    (node: PageDocumentTreeNode) =>
      getNodeLabel(node.id, node.data, doc.registry, doc, intl),
    [doc, intl],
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
          source: 'node',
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
      draggedId: string | null,
    ) => {
      const { type } = targetNode.data

      if (type === NODE_TYPE_SLOT && position !== 'inside') return false
      if (
        type !== NODE_TYPE_SLOT &&
        position === 'inside' &&
        !doc.registry[type]?.slots
      ) {
        return false
      }

      const draggedType = draggedId
        ? doc.getNodeType(draggedId)
        : store.getState().draggedComponentType
      if (
        draggedType &&
        !doc.canDropType(draggedType, targetNode.id, position)
      ) {
        return false
      }

      return true
    },
    [doc, store],
  )

  const resolveInsideTarget = useCallback(
    (targetId: string) => {
      const slot = firstSlotName(doc, targetId)
      return slot ? `${targetId}:${slot}` : targetId
    },
    [doc],
  )

  const handleDrop = useCallback(
    (event: TreeDropEvent) => {
      const { targetId, position } = event
      const finalTargetId =
        position === 'inside' ? resolveInsideTarget(targetId) : targetId

      try {
        if (event.kind === 'move') {
          doc.moveNodeRelativeTo(event.draggedId, finalTargetId, position)
        } else {
          doc.addNodeRelativeTo(finalTargetId, position, event.componentType)
        }
      } catch (error) {
        console.error(
          'invariant: drop passed validation but mutation threw',
          error,
        )
      }
    },
    [doc, resolveInsideTarget],
  )

  const handleDragStartNode = useCallback(
    (nodeId: string) => {
      setDragState(true, iframeId, nodeId)
    },
    [setDragState, iframeId],
  )

  const handleDragEnd = useCallback(() => {
    setDragState(false, null, null)
  }, [setDragState])

  const canRename = useCallback(
    (node: PageDocumentTreeNode) => node.data.type !== NODE_TYPE_SLOT,
    [],
  )

  const handleRename = useCallback(
    (nodeId: string, newLabel: string) => {
      const type = doc.getNodeType(nodeId)
      if (!type || type === NODE_TYPE_SLOT) return
      doc.setNodeName(nodeId, newLabel)
    },
    [doc],
  )

  const renderNodeActions = useCallback(
    (nodeId: string) => {
      const node = doc.getNode(nodeId)
      if (!node || node.type === NODE_TYPE_SLOT) return null

      return (
        <Menu.Root>
          <Menu.Trigger
            render={
              <IconButton
                variant="ghost"
                size="sm"
                aria-label={intl.formatMessage(messages.nodeActions)}
              />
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
    [doc, intl],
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
      onRename={handleRename}
      canRename={canRename}
      showSearch
      enableDragDrop
      canDrag={canDrag}
      canDrop={canDrop}
      onDrop={handleDrop}
      onDragStartNode={handleDragStartNode}
      onDragEnd={handleDragEnd}
      renderNodeActions={renderNodeActions}
      emptyState={<EmptyStructureDropZone doc={doc} />}
    />
  )
})
