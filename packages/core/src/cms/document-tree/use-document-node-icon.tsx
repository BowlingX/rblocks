'use client'

import { useCallback } from 'react'

import { File, Folder, House } from 'lucide-react'

import { useOptionalWorkspaceConfig } from '#app/workspace-config.jsx'
import { storedTreeIcon } from '#cms/tree-core'
import { ownValue } from '#utils/own-value.js'

import type { DocumentTreeNode } from './data-source.js'

import { isHomepage } from './homepage.js'

export function useDocumentNodeIcon() {
  const registry = useOptionalWorkspaceConfig()?.documentTypeRegistry
  return useCallback(
    (node: DocumentTreeNode) => {
      const stored = storedTreeIcon(node.icon)
      if (stored) return stored
      if (node.nodeType === 'folder') return <Folder />
      if (isHomepage(node)) return <House />
      return ownValue(registry, node.type)?.treeIcon ?? <File />
    },
    [registry],
  )
}
