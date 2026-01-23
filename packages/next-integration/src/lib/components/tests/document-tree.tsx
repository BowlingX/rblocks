'use client';

import { Rows01 } from '@untitledui/icons/Rows01';
import { Type01 } from '@untitledui/icons/Type01';
import { useCallback, useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type {
  NodeData,
  PageDocument,
  SchemaRegistry,
} from '@/lib/cms/document';
import { Tree, type TreeDropEvent } from '@/lib/components/ui/tree';
import {
  createPageDocumentDataSource,
  type PageDocumentTreeNode,
} from '@/lib/components/ui/tree/adapters';
import { getSelectionInfo } from './editor-selection';
import { useEditorStore } from './editor-store';

interface DocumentTreeProps {
  doc: PageDocument<SchemaRegistry>;
  /** The iframe ID this tree is associated with */
  iframeId: string;
}

function getNodeLabel(node: NodeData): string {
  if (node.type === '$slot') {
    return node.slotName || 'slot';
  }
  if (node.type === 'text') {
    const content = node.props?.content as string;
    const tag = node.props?.tag as string;
    return content
      ? `${tag}: ${content.slice(0, 20)}${content.length > 20 ? '…' : ''}`
      : node.type;
  }
  if (node.type === 'stack') {
    const direction = node.props?.direction as string;
    return direction === 'horizontal' ? 'Row' : 'Stack';
  }
  return node.type;
}

function getNodeLabelFromTreeNode(node: PageDocumentTreeNode): string {
  return getNodeLabel(node.data);
}

function getNodeIcon(node: NodeData) {
  if (node.type === 'stack') {
    return <Rows01 />;
  }
  if (node.type === 'text') {
    return <Type01 />;
  }
  return null;
}

function getNodeIconFromTreeNode(node: PageDocumentTreeNode) {
  return getNodeIcon(node.data);
}

export function DocumentTree({ doc, iframeId }: DocumentTreeProps) {
  const { selectedNodeId, hoveredNodeId, transformedElementRef, iframes } =
    useEditorStore(
      useShallow((s) => ({
        selectedNodeId: s.selectedNodeId,
        hoveredNodeId: s.hoveredNodeId,
        transformedElementRef: s.transformedElementRef,
        iframes: s.iframes,
      })),
    );
  const setSelected = useEditorStore((s) => s.setSelected);
  const setHovered = useEditorStore((s) => s.setHovered);

  const dataSource = useMemo(() => createPageDocumentDataSource(doc), [doc]);

  const handleSelectChange = useCallback(
    (id: string | null) => {
      if (!id) {
        setSelected(null, null, null);
        return;
      }

      if (!transformedElementRef) {
        setSelected(iframeId, id, null);
        return;
      }

      // Get full selection info with rect and parent
      const selectionInfo = getSelectionInfo(
        transformedElementRef,
        iframes,
        iframeId,
        id,
      );

      if (selectionInfo) {
        setSelected(
          selectionInfo.iframeId,
          selectionInfo.nodeId,
          selectionInfo.rect,
          selectionInfo.parent?.nodeId,
          selectionInfo.parent?.rect,
        );
      } else {
        setSelected(iframeId, id, null);
      }
    },
    [setSelected, iframes, iframeId, transformedElementRef],
  );

  const handleHoverChange = useCallback(
    (id: string | null) => {
      if (!id) {
        setHovered(null);
        return;
      }

      if (!transformedElementRef) {
        setHovered(null);
        return;
      }

      // Get selection info to get the element and rect
      const info = getSelectionInfo(
        transformedElementRef,
        iframes,
        iframeId,
        id,
      );
      if (info) {
        setHovered({
          iframeId: info.iframeId,
          nodeId: info.nodeId,
          rect: info.rect,
          element: info.element,
        });
      } else {
        setHovered(null);
      }
    },
    [setHovered, iframes, iframeId, transformedElementRef],
  );

  const handleDrop = useCallback(
    (event: TreeDropEvent) => {
      const { draggedId, targetId, position } = event;

      if (position === 'inside') {
        // Move into target as child
        doc.moveNode(draggedId, targetId);
      } else {
        // Move before/after target (same parent)
        const targetParent = doc.tree.getNodeParentFromKey(targetId);
        if (!targetParent) return;

        doc.moveNode(draggedId, targetParent);

        // Reorder within parent
        const siblings = doc.getChildren(targetParent);
        const targetIndex = siblings.indexOf(targetId);
        const newIndex = position === 'before' ? targetIndex : targetIndex + 1;
        doc.moveNode(draggedId, targetParent, newIndex);
      }
    },
    [doc],
  );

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
      onDrop={handleDrop}
      defaultExpandedIds={[]}
    />
  );
}
