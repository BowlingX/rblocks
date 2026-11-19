'use client'

import { useCallback, useMemo } from 'react'

import type { IntlShape } from 'react-intl'

import { compact } from 'es-toolkit'

import type { DocumentTreeRowFragment } from '#gql/graphql.js'
import type { CustomControlProps } from '#ui/form/json-form'

import { documentTreeDescriptor, useDocumentNodeIcon } from '#cms/document-tree'
import {
  type DocumentTreeNode,
  createDocumentTreeDataSource,
} from '#cms/document-tree/data-source.js'
import { useTreeChangeSubscription, useTreeData } from '#cms/tree-core'
import { useTreeNodeLabel } from '#editor/sidebar/tree-browser'

import type { LinkFieldValue } from '../link/types.js'

import {
  acceptsDocumentType,
  type LinkControlOptions,
  linkMarker,
} from '../link/helpers.js'
import { messages } from './link.lang.js'

type LinkTreeProps = Pick<
  CustomControlProps<unknown, LinkControlOptions>,
  'options' | 'id' | 'disabled' | 'readOnly' | 'onFocus' | 'onBlur'
>

const documentRowIds = (rows: readonly DocumentTreeRowFragment[]) =>
  new Map(
    rows.flatMap((row) =>
      row.__typename === 'PageNode' && row.documentId
        ? [[row.documentId, row.rowId] as const]
        : [],
    ),
  )

const parentIds = (rows: readonly DocumentTreeRowFragment[]) => [
  ...new Set(compact(rows.map((row) => row.parentId))),
]

/** A stored link's label while its page is not in the tree; the plain path while the tree loads. */
export const missingLinkLabel = (
  intl: IntlShape,
  link: LinkFieldValue,
  pending: boolean,
) =>
  pending
    ? link.slugPath
    : intl.formatMessage(messages.missing, { path: link.slugPath })

/** The page tree behind the link controls, with the TreeSelect props they share. */
export function useLinkTree({
  options,
  id,
  disabled,
  readOnly,
  onFocus,
  onBlur,
}: LinkTreeProps) {
  const { dataSource, rows, allNodes, loading, error } = useTreeData(
    documentTreeDescriptor,
    'cache-first',
  )
  useTreeChangeSubscription(documentTreeDescriptor, rows !== undefined)
  const pending = loading || error !== undefined
  const resolvedDataSource = useMemo(
    () => dataSource ?? createDocumentTreeDataSource([]),
    [dataSource],
  )
  const getNodeLabel = useTreeNodeLabel()
  const getNodeIcon = useDocumentNodeIcon()
  const rowIdByDocumentId = useMemo(() => documentRowIds(allNodes), [allNodes])
  const defaultExpandedIds = useMemo(() => parentIds(allNodes), [allNodes])

  const isNodeSelectable = useCallback(
    (node: DocumentTreeNode) =>
      node.documentId !== null && acceptsDocumentType(options, node.type),
    [options],
  )

  const toLinkValue = useCallback(
    (rowId: string): LinkFieldValue | null => {
      const node = resolvedDataSource.getNode(rowId)
      if (!node?.documentId || node.slugPath == null) return null
      return linkMarker(node.documentId, node.slugPath)
    },
    [resolvedDataSource],
  )

  return {
    selectProps: {
      dataSource: resolvedDataSource,
      getNodeLabel,
      getNodeIcon,
      isNodeSelectable,
      defaultExpandedIds,
      id,
      disabled: disabled || pending,
      readOnly,
      onFocus,
      onBlur,
      clearable: true,
    },
    pending,
    rowIdByDocumentId,
    toLinkValue,
  }
}
