'use client'

import { useMemo } from 'react'

import { Folder, FolderRoot, House } from 'lucide-react'

import type { TreeKind } from '#gql/graphql.js'

import { assetTreeDescriptor } from '#cms/asset-tree'
import {
  isHomepage,
  useDocumentNodeIcon,
  useDocumentTreeData,
} from '#cms/document-tree'
import { getSymbolNodeIcon, symbolTreeDescriptor } from '#cms/symbol-tree'
import { getTemplateNodeIcon, templateTreeDescriptor } from '#cms/template-tree'
import { useTreeData } from '#cms/tree-core'
import {
  documentNesting,
  documentNestingType,
  folderOnlyNesting,
} from '#editor/sidebar/tree-browser/nesting-policy.js'
import { withoutNodes } from '#ui/tree'

import type { TreeLocationSource } from './tree-location-context.js'

const folderIcon = () => <Folder />

interface TreeLocationState {
  location: TreeLocationSource | null
  locationError: unknown
}

/** Loads `tree` so a location picker offers only the parents a `childNodeType` node may live under. */
export function useTreeLocationSource(
  tree: TreeKind | null,
  childNodeType: string,
): TreeLocationState {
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
      document: {
        ...document,
        dataSource:
          document.dataSource && withoutNodes(document.dataSource, isHomepage),
        getNodeIcon: getDocumentNodeIcon,
      },
      symbol: { ...symbol, getNodeIcon: getSymbolNodeIcon },
      template: { ...template, getNodeIcon: getTemplateNodeIcon },
      asset: { ...asset, getNodeIcon: folderIcon },
    }[tree]
    if (!dataSource) return { location: null, locationError: error }
    const isDocument = tree === 'document'
    const nesting = isDocument ? documentNesting : folderOnlyNesting
    return {
      location: {
        dataSource,
        rootIcon: isDocument ? <House /> : <FolderRoot />,
        getNodeIcon,
        isNodeSelectable: (node) =>
          nesting(childNodeType, documentNestingType(node)),
      },
      locationError: undefined,
    }
  }, [
    tree,
    childNodeType,
    document,
    symbol,
    template,
    asset,
    getDocumentNodeIcon,
  ])
}
