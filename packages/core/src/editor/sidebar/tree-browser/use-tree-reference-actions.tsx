'use client'

import type { TreeNode } from '#ui/tree/tree-data-source.js'

import { UsageConfirm, UsageDialog } from '#cms/references'
import {
  type ConfirmCopy,
  type ConfirmFollowUp,
  useConfirmAction,
  useDialogSubject,
} from '#ui/dialog'

import { messages } from './tree-browser.lang.js'
import { type LabelledNode, useTreeNodeLabel } from './use-tree-node-label.js'

const DELETE_COPY: ConfirmCopy = {
  title: messages.confirmDeleteTitle,
  description: messages.confirmDeleteDescription,
  action: messages.deleteNode,
  destructive: true,
}

interface NodeSource {
  getNode: (nodeId: string) => (TreeNode & LabelledNode) | null
}

/** "Delete" confirms with the references it would break, "Referenced by…" lists them; render `dialogs` as panel siblings. */
export function useTreeReferenceActions(
  source: NodeSource | null,
  onDelete: (nodeId: string) => Promise<ConfirmFollowUp>,
) {
  const nodeLabel = useTreeNodeLabel()
  const labelOf = (nodeId: string) => {
    const node = source?.getNode(nodeId)
    return node ? nodeLabel(node) : ''
  }
  const deleteConfirm = useConfirmAction(DELETE_COPY, onDelete, (nodeId) => ({
    name: labelOf(nodeId),
  }))
  const referencedBy = useDialogSubject<string>()
  const dialogs = (
    <>
      <UsageConfirm
        {...deleteConfirm.dialog}
        nodeId={deleteConfirm.subject}
        impact="document"
      />
      <UsageDialog
        nodeId={referencedBy.subject}
        variant="referencedBy"
        name={referencedBy.subject ? labelOf(referencedBy.subject) : ''}
        open={referencedBy.open}
        onOpenChange={referencedBy.onOpenChange}
        onOpenChangeComplete={referencedBy.onOpenChangeComplete}
      />
    </>
  )
  return {
    requestDelete: deleteConfirm.request,
    showReferencedBy: referencedBy.show,
    dialogs,
  }
}
