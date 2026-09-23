'use client'

import type { TreeNode } from '#ui/tree/tree-data-source.js'

import { UsageConfirm, UsageDialog, useUsageConfirm } from '#cms/references'
import {
  type ConfirmCopy,
  type ConfirmFollowUp,
  useDialogSubject,
} from '#ui/dialog'

import { messages } from './tree-browser.lang.js'
import {
  type LabelledNode,
  useTreeNodeLabelById,
} from './use-tree-node-label.js'

const DELETE_COPY: ConfirmCopy = {
  title: messages.confirmDeleteTitle,
  description: messages.confirmDeleteDescription,
  action: messages.deleteNode,
  destructive: true,
}

const identity = (nodeId: string) => nodeId

interface NodeSource {
  getNode: (nodeId: string) => (TreeNode & LabelledNode) | null
}

/**
 * Node actions that depend on references: "Delete" confirms with the
 * references it would break, "Referenced by…" lists them. Returns the triggers
 * and the dialogs to render as panel siblings.
 */
export function useTreeReferenceActions(
  source: NodeSource | null,
  onDelete: (nodeId: string) => Promise<ConfirmFollowUp>,
) {
  const labelOf = useTreeNodeLabelById(source)
  const deleteConfirm = useUsageConfirm(
    DELETE_COPY,
    onDelete,
    (nodeId) => ({ name: labelOf(nodeId) }),
    { nodeIdOf: identity, impact: 'document' },
  )
  const referencedBy = useDialogSubject<string>()
  const dialogs = (
    <>
      <UsageConfirm {...deleteConfirm.dialog} />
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
