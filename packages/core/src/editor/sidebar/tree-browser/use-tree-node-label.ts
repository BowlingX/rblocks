'use client'

import { useCallback } from 'react'

import { useIntl } from 'react-intl'

import { messages } from './tree-browser.lang.js'

export interface LabelledNode {
  name: string
  slug: string | null
}

/** Row label: trimmed name, else slug, else "Untitled". */
export function useTreeNodeLabel() {
  const intl = useIntl()
  return useCallback(
    (node: LabelledNode) =>
      node.name.trim() || node.slug || intl.formatMessage(messages.untitled),
    [intl],
  )
}

interface LabelSource {
  getNode: (nodeId: string) => LabelledNode | null
}

/** Label of the node with the given id; empty while it is not loaded. */
export function useTreeNodeLabelById(source: LabelSource | null) {
  const nodeLabel = useTreeNodeLabel()
  return useCallback(
    (nodeId: string) => {
      const node = source?.getNode(nodeId)
      return node ? nodeLabel(node) : ''
    },
    [source, nodeLabel],
  )
}
