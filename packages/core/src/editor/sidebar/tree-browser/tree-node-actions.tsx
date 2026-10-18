'use client'

import { useCallback } from 'react'

import {
  Copy,
  FilePenLine,
  Globe,
  History,
  Link2,
  Pencil,
  Trash2,
} from 'lucide-react'
import { FormattedMessage } from 'react-intl'

import { Menu } from '#ui/menu'

import { NodeActionsMenu } from './node-actions-menu.js'

interface ActionNode {
  nodeType: string
  documentId: string | null
}

interface TreeNodeActionsProps {
  nodeId: string
  node?: ActionNode | null
  onDelete: (nodeId: string) => void
  onEdit: (nodeId: string) => void
  /** Leaf nodes show a "Duplicate" action. */
  onDuplicate: (nodeId: string) => void
  /** When provided, leaf nodes (with a documentId) show a "History…" action. */
  onHistory?: (nodeId: string) => void
  /** When provided, leaf nodes show a "Referenced by…" action. */
  onReferencedBy?: (nodeId: string) => void
  onOpenDraft?: (documentId: string) => void
  onOpenLive?: (documentId: string) => void
}

export function TreeNodeActions({
  nodeId,
  node,
  onDelete,
  onEdit,
  onDuplicate,
  onHistory,
  onReferencedBy,
  onOpenDraft,
  onOpenLive,
}: TreeNodeActionsProps) {
  const isLeaf = Boolean(node && node.nodeType !== 'folder' && node.documentId)
  const showHistory = Boolean(onHistory && isLeaf)
  const showReferencedBy = Boolean(onReferencedBy && isLeaf)
  const openDraft = useCallback(() => {
    if (node?.documentId) onOpenDraft?.(node.documentId)
  }, [node, onOpenDraft])
  const openLive = useCallback(() => {
    if (node?.documentId) onOpenLive?.(node.documentId)
  }, [node, onOpenLive])
  return (
    <NodeActionsMenu>
      {isLeaf && onOpenDraft && (
        <Menu.Item icon={<FilePenLine />} onClick={openDraft}>
          <FormattedMessage defaultMessage="Open draft" />
        </Menu.Item>
      )}
      {isLeaf && onOpenLive && (
        <Menu.Item icon={<Globe />} onClick={openLive}>
          <FormattedMessage defaultMessage="Open live" />
        </Menu.Item>
      )}
      {/* oxlint-disable-next-line react-perf/jsx-no-new-function-as-prop */}
      <Menu.Item icon={<Pencil />} onClick={() => onEdit(nodeId)}>
        <FormattedMessage defaultMessage="Edit…" />
      </Menu.Item>
      {isLeaf && (
        // oxlint-disable-next-line react-perf/jsx-no-new-function-as-prop
        <Menu.Item icon={<Copy />} onClick={() => onDuplicate(nodeId)}>
          <FormattedMessage defaultMessage="Duplicate" />
        </Menu.Item>
      )}
      {showHistory && (
        // oxlint-disable-next-line react-perf/jsx-no-new-function-as-prop
        <Menu.Item icon={<History />} onClick={() => onHistory?.(nodeId)}>
          <FormattedMessage defaultMessage="History…" />
        </Menu.Item>
      )}
      {showReferencedBy && (
        // oxlint-disable-next-line react-perf/jsx-no-new-function-as-prop
        <Menu.Item icon={<Link2 />} onClick={() => onReferencedBy?.(nodeId)}>
          <FormattedMessage defaultMessage="Referenced by…" />
        </Menu.Item>
      )}
      <Menu.Item
        icon={<Trash2 />}
        tone="destructive"
        // oxlint-disable-next-line react-perf/jsx-no-new-function-as-prop
        onClick={() => onDelete(nodeId)}
      >
        <FormattedMessage defaultMessage="Delete" />
      </Menu.Item>
    </NodeActionsMenu>
  )
}
