'use client'

import { memo, useCallback, useMemo } from 'react'

import { Atom, Component, Trash2 } from 'lucide-react'
import { useIntl } from 'react-intl'
import { useShallow } from 'zustand/react/shallow'

import {
  NODE_TYPE_SLOT,
  type NodeData,
  type PageDocument,
  type SchemaRegistry,
} from '#cms'
import { useIsTrashedSymbolRef } from '#cms/symbol-tree'
import { useEditorCanvasContext, useEditorCanvasStore } from '#editor/canvas'
import { rememberView } from '#editor/canvas/editor-canvas-store.js'
import { useEditorFrames } from '#editor/editor-frames-context.jsx'
import {
  useEditorStore,
  useEditorStoreApi,
} from '#editor/editor-store-context.jsx'
import { insertComponent } from '#editor/insert/insert-placement.js'
import { NodeActionsMenuItems } from '#editor/node-actions'
import { getNodeLabel } from '#editor/node-label.js'
import { getSelectionInfo, selectionFor } from '#editor/selection.js'
import { useActiveDocument } from '#editor/use-active-document.js'
import { type DropPosition, Tree, type TreeDropEvent } from '#ui/tree'
import {
  type PageDocumentTreeNode,
  createPageDocumentDataSource,
} from '#ui/tree/adapters'
import { ownValue } from '#utils/own-value.js'

import { NodeActionsMenu } from '../tree-browser/node-actions-menu.js'
import { TreeSkeleton } from '../tree-browser/tree-browser-panel.js'
import { canDropOnNode } from './can-drop.js'
import { EmptyStructureDropZone } from './empty-structure-drop-zone.js'
import styles from './structure-tree.module.css'

type Doc = PageDocument<SchemaRegistry>

/** Default icon for slot nodes */
const slotIcon = <Atom />

/** Default fallback icon for unknown component types */
const defaultIcon = <Component />

const trashedSymbolIcon = <Trash2 />

interface StructureTreeProps {
  doc: Doc
}

/**
 * Get the icon for a node from the schema registry.
 * Falls back to slot icon for $slot types, or default icon for unknown types.
 */
function getNodeIcon(node: NodeData, registry: SchemaRegistry) {
  if (node.type === NODE_TYPE_SLOT) {
    return slotIcon
  }
  const schema = ownValue(registry, node.type)
  return schema?.treeIcon ?? defaultIcon
}

const isComponentNode = (node: PageDocumentTreeNode) =>
  node.data.type !== NODE_TYPE_SLOT

function useNodePresentation(doc: Doc) {
  const intl = useIntl()
  const getLabel = useCallback(
    (node: PageDocumentTreeNode) => getNodeLabel(node.id, node.data, doc, intl),
    [doc, intl],
  )
  const isTrashedSymbolRef = useIsTrashedSymbolRef()
  const getIcon = useCallback(
    (node: PageDocumentTreeNode) =>
      isTrashedSymbolRef(doc, node.id)
        ? trashedSymbolIcon
        : getNodeIcon(node.data, doc.registry),
    [doc, isTrashedSymbolRef],
  )
  const rename = useCallback(
    (nodeId: string, newLabel: string) => {
      const type = doc.getNodeType(nodeId)
      if (!type || type === NODE_TYPE_SLOT) return
      doc.setNodeName(nodeId, newLabel)
    },
    [doc],
  )
  const renderActions = useCallback(
    (nodeId: string) => {
      const node = doc.getNode(nodeId)
      if (!node || node.type === NODE_TYPE_SLOT) return null
      return (
        <NodeActionsMenu>
          <NodeActionsMenuItems doc={doc} nodeId={nodeId} />
        </NodeActionsMenu>
      )
    },
    [doc],
  )
  return { getLabel, getIcon, rename, renderActions }
}

/** Mirrors outline selection and hover onto the canvas frame `iframeId`. */
function useCanvasHighlight(iframeId: string) {
  const { transformedElementRef, iframes, setSelected, setHovered } =
    useEditorStore(
      useShallow((s) => ({
        transformedElementRef: s.transformedElementRef,
        iframes: s.iframes,
        setSelected: s.setSelected,
        setHovered: s.setHovered,
      })),
    )
  const scrollToRect = useEditorCanvasStore((s) => s.scrollToRect)

  const select = useCallback(
    (id: string | null) => {
      if (!id) {
        setSelected(null)
        return
      }
      const selection = selectionFor(
        { transformedElementRef, iframes },
        iframeId,
        id,
      )
      setSelected(selection)
      if (selection.rect) scrollToRect(selection.rect)
    },
    [setSelected, iframes, iframeId, transformedElementRef, scrollToRect],
  )

  const hover = useCallback(
    (id: string | null) => {
      const info =
        id && transformedElementRef
          ? getSelectionInfo(transformedElementRef, iframes, iframeId, id)
          : null
      setHovered(
        info && {
          iframeId: info.iframeId,
          nodeId: info.nodeId,
          rect: info.rect,
          element: info.element,
          isSymbol: info.isSymbol,
          source: 'node',
        },
      )
    },
    [setHovered, iframes, iframeId, transformedElementRef],
  )

  return { select, hover }
}

/** Drag and drop within the outline, and drops of new components from the panel. */
function useOutlineDrop(doc: Doc, iframeId: string) {
  const store = useEditorStoreApi()
  const setDragState = useEditorStore((s) => s.setDragState)

  const canDrop = useCallback(
    (
      targetNode: PageDocumentTreeNode,
      position: DropPosition,
      draggedId: string | null,
    ) => {
      const draggedType = draggedId
        ? doc.getNodeType(draggedId)
        : store.getState().draggedComponentType
      return canDropOnNode(
        doc,
        { id: targetNode.id, type: targetNode.data.type },
        position,
        draggedType,
      )
    },
    [doc, store],
  )

  const drop = useCallback(
    (event: TreeDropEvent) => {
      const { targetId, position } = event
      try {
        if (event.kind === 'move') {
          doc.moveNodeRelativeTo(event.draggedId, targetId, position)
        } else {
          insertComponent(doc, event.componentType, {
            nodeId: targetId,
            position,
          })
        }
      } catch (error) {
        console.error(
          'invariant: drop passed validation but mutation threw',
          error,
        )
      }
    },
    [doc],
  )

  const dragStart = useCallback(
    (nodeId: string) => setDragState(true, iframeId, nodeId),
    [setDragState, iframeId],
  )
  const dragEnd = useCallback(
    () => setDragState(false, null, null),
    [setDragState],
  )

  return { canDrop, drop, dragStart, dragEnd }
}

function useRememberedOutline(documentId: string) {
  const canvas = useEditorCanvasContext()
  const defaultExpandedIds = useMemo(
    () => Array.from(canvas.views.get(documentId)?.expandedIds ?? []),
    [canvas, documentId],
  )
  const remember = useCallback(
    (expandedIds: Set<string>) =>
      rememberView(canvas, documentId, { expandedIds }),
    [canvas, documentId],
  )
  return { defaultExpandedIds, remember }
}

export const StructureTree = memo(function StructureTree({
  doc,
}: StructureTreeProps) {
  const iframeId = useEditorFrames().primary
  const { selectedNodeId, hoveredNodeId, draggedNodeId } = useEditorStore(
    useShallow((s) => ({
      selectedNodeId: s.selectedNodeId,
      hoveredNodeId: s.hoveredNodeId,
      draggedNodeId: s.draggedNodeId,
    })),
  )
  const dataSource = useMemo(() => createPageDocumentDataSource(doc), [doc])
  const nodes = useNodePresentation(doc)
  const highlight = useCanvasHighlight(iframeId)
  const dnd = useOutlineDrop(doc, iframeId)
  const outline = useRememberedOutline(doc.documentId)
  const { loading } = useActiveDocument()

  return (
    <div className={styles['scope']} data-node-keys>
      <Tree
        key={doc.documentId}
        defaultExpandedIds={outline.defaultExpandedIds}
        onExpandedChange={outline.remember}
        dataSource={dataSource}
        getNodeLabel={nodes.getLabel}
        getNodeIcon={nodes.getIcon}
        selectedId={selectedNodeId}
        onSelectChange={highlight.select}
        hoveredId={hoveredNodeId}
        onHoverChange={highlight.hover}
        onRename={nodes.rename}
        canRename={isComponentNode}
        showSearch
        enableDragDrop
        canDrag={isComponentNode}
        canDrop={dnd.canDrop}
        onDrop={dnd.drop}
        onDragStartNode={dnd.dragStart}
        onDragEnd={dnd.dragEnd}
        externalDraggedId={draggedNodeId}
        renderNodeActions={nodes.renderActions}
        emptyState={
          loading ? <TreeSkeleton /> : <EmptyStructureDropZone doc={doc} />
        }
      />
    </div>
  )
})
