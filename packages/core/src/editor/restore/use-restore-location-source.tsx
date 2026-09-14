'use client'

import { useMemo } from 'react'

import { Folder } from 'lucide-react'

import { assetTreeDescriptor } from '#cms/asset-tree'
import { useDocumentNodeIcon, useDocumentTreeData } from '#cms/document-tree'
import { getSymbolNodeIcon, symbolTreeDescriptor } from '#cms/symbol-tree'
import { getTemplateNodeIcon, templateTreeDescriptor } from '#cms/template-tree'
import { useTreeData } from '#cms/tree-core'
import {
  documentNesting,
  folderOnlyNesting,
} from '#editor/sidebar/tree-browser/nesting-policy.js'

import type { RestoreConflict } from './restore-conflict.types.js'
import type { RestoreLocationSource } from './restore-location-context.js'

const folderIcon = () => <Folder />

export interface RestoreLocationState {
  location: RestoreLocationSource | null
  locationError: unknown
}

/** Loads the tree of the conflicting row so the location picker offers only valid parents. */
export function useRestoreLocationSource(
  conflict: RestoreConflict | null,
): RestoreLocationState {
  const row = conflict?.kind === 'parent' ? conflict.row : null
  const tree = row?.tree ?? null
  const rowNodeType = row?.nodeType ?? tree ?? 'document'
  const document = useDocumentTreeData(
    undefined,
    'cache-first',
    tree !== 'document',
  )
  const symbol = useTreeData(
    symbolTreeDescriptor,
    undefined,
    'cache-first',
    tree !== 'symbol',
  )
  const template = useTreeData(
    templateTreeDescriptor,
    undefined,
    'cache-first',
    tree !== 'template',
  )
  const asset = useTreeData(
    assetTreeDescriptor,
    undefined,
    'cache-first',
    tree !== 'asset',
  )
  const getDocumentNodeIcon = useDocumentNodeIcon()

  return useMemo(() => {
    if (!tree) return { location: null, locationError: undefined }
    const { dataSource, getNodeIcon, error } = {
      document: { ...document, getNodeIcon: getDocumentNodeIcon },
      symbol: { ...symbol, getNodeIcon: getSymbolNodeIcon },
      template: { ...template, getNodeIcon: getTemplateNodeIcon },
      asset: { ...asset, getNodeIcon: folderIcon },
    }[tree]
    if (!dataSource) return { location: null, locationError: error }
    const nesting = tree === 'document' ? documentNesting : folderOnlyNesting
    return {
      location: {
        dataSource,
        getNodeIcon,
        isNodeSelectable: (node) => nesting(rowNodeType, node.nodeType),
      },
      locationError: undefined,
    }
  }, [
    tree,
    rowNodeType,
    document,
    symbol,
    template,
    asset,
    getDocumentNodeIcon,
  ])
}
