'use client'

import { useFragment } from '@apollo/client/react'
import { useMatch } from 'react-router'

import { WorkspaceBreadcrumbDocumentFragment } from './operations.js'

/**
 * Resolves the currently-open document's id from the URL via the Apollo cache.
 * Returns null while the page tree row hasn't been fetched (e.g. during route
 * transitions) or when no `/documents/:documentTreeId/*` route is matched.
 */
export function useActiveDocumentId(): string | null {
  const match = useMatch('/documents/:documentTreeId/*')
  const documentTreeId = match?.params['documentTreeId'] ?? null
  const fragment = useFragment({
    fragment: WorkspaceBreadcrumbDocumentFragment,
    from: documentTreeId
      ? { __typename: 'PageNode', rowId: documentTreeId }
      : null,
  })
  if (!documentTreeId || !fragment.complete) return null
  if (fragment.data.__typename !== 'PageNode') return null
  return fragment.data.documentId ?? null
}
