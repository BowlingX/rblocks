'use client'

import { useMemo } from 'react'

import type * as Y from 'yjs'

import type { WorkspaceConfigValue } from '#app/workspace-config.jsx'

import { createPageDocument } from '#cms'
import { useDeferredDestroy } from '#utils/use-deferred-destroy.js'

type OwnedDocumentConfig = Pick<
  WorkspaceConfigValue,
  'schemaRegistry' | 'documentTypeRegistry'
>

/** The page document over `ydoc`; the previous instance is destroyed after the DOM update that follows a switch or unmount. */
export function useOwnedPageDocument(
  ydoc: Y.Doc | null,
  documentId: string | null,
  config: OwnedDocumentConfig,
) {
  const doc = useMemo(
    () =>
      ydoc && documentId
        ? createPageDocument({
            ydoc,
            registry: config.schemaRegistry,
            documentId,
            documentTypeRegistry: config.documentTypeRegistry,
          })
        : null,
    [ydoc, config.schemaRegistry, documentId, config.documentTypeRegistry],
  )
  useDeferredDestroy(doc)
  return doc
}
