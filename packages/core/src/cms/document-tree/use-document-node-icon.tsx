'use client'

import { useCallback } from 'react'

import { File, Folder } from 'lucide-react'

import { useOptionalWorkspaceConfig } from '#app/workspace-config.jsx'

import type { DocumentTreeNode } from './data-source.js'

export function useDocumentNodeIcon() {
  const registry = useOptionalWorkspaceConfig()?.documentTypeRegistry
  return useCallback(
    (node: DocumentTreeNode) => {
      if (node.nodeType === 'folder') return <Folder />
      return (node.type ? registry?.[node.type]?.treeIcon : null) ?? <File />
    },
    [registry],
  )
}
