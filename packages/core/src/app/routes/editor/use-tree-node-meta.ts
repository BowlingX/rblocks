import { useQuery } from '@apollo/client/react'

import {
  DocumentTreeRowFragment,
  FetchDocumentTreeNodeQuery,
} from '#cms/document-tree'
import { useFragment } from '#gql/fragment-masking.js'

export interface TreeNodeMeta {
  documentId: string | null
  /** The default variant for this document, as resolved by the server. */
  defaultVariantIdFromDb: string | null
}

export function useTreeNodeMeta(documentTreeId: string | null): {
  meta: TreeNodeMeta | null
  loading: boolean
} {
  const { data, loading } = useQuery(FetchDocumentTreeNodeQuery, {
    variables: { rowId: documentTreeId ?? '' },
    skip: !documentTreeId,
  })
  const node = data?.documentTrees?.nodes?.[0]
  const row = useFragment(DocumentTreeRowFragment, node)
  if (!documentTreeId || !row || !node || row.__typename !== 'PageNode') {
    return { meta: null, loading }
  }
  return {
    meta: {
      documentId: row.documentId ?? null,
      defaultVariantIdFromDb:
        node.__typename === 'PageNode'
          ? (node.defaultVariant?.rowId ?? null)
          : null,
    },
    loading,
  }
}
