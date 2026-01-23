'use client';

import { Rows01 } from '@untitledui/icons/Rows01';
import { Type01 } from '@untitledui/icons/Type01';
import { useCallback } from 'react';
import type {
  NodeData,
  PageDocument,
  SchemaRegistry,
} from '@/lib/cms/document';
import { Tree, type TreeDropEvent } from '@/lib/components/ui/tree';
import { useEditorStore } from './editor-store';

interface DocumentTreeProps {
  doc: PageDocument<SchemaRegistry>;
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

function getNodeIcon(node: NodeData) {
  if (node.type === 'stack') {
    return <Rows01 />;
  }
  if (node.type === 'text') {
    return <Type01 />;
  }
  return null;
}

export function DocumentTree({ doc }: DocumentTreeProps) {
  const selectedNodeId = useEditorStore((s) => s.selectedNodeId);
  const setSelected = useEditorStore((s) => s.setSelected);

  const handleSelectChange = useCallback(
    (id: string | null) => {
      // Update editor store selection (without rect info - tree doesn't have that)
      setSelected(null, id, null);
    },
    [setSelected],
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
      doc={doc}
      getNodeLabel={getNodeLabel}
      getNodeIcon={getNodeIcon}
      selectedId={selectedNodeId}
      onSelectChange={handleSelectChange}
      showSearch
      enableDragDrop
      onDrop={handleDrop}
      defaultExpandedIds={[]}
    />
  );
}
