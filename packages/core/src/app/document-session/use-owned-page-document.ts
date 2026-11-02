'use client'

import { useLayoutEffect, useState } from 'react'

import type * as Y from 'yjs'

import type { WorkspaceConfigValue } from '#app/workspace-config.jsx'
import type { SchemaRegistry } from '#cms/document/types.js'

import {
  type PageDocument,
  createPageDocument,
} from '#cms/document/create-page-document.js'
import { scheduleAfterDomUpdate } from '#utils/schedule-after-dom-update.js'

type OwnedDocumentConfig = Pick<
  WorkspaceConfigValue,
  'schemaRegistry' | 'documentTypeRegistry'
>

interface OwnedDocument {
  doc: PageDocument<SchemaRegistry>
  ydoc: Y.Doc
  documentId: string
}

/**
 * The page document over `ydoc`, created on commit so a render React discards leaves no observers behind.
 * A registry change, e.g. a new locale, keeps the current instance until its replacement commits.
 * The previous instance is destroyed after the DOM update that follows a switch or unmount.
 */
export function useOwnedPageDocument(
  ydoc: Y.Doc | null,
  documentId: string | null,
  config: OwnedDocumentConfig,
) {
  const { schemaRegistry, documentTypeRegistry } = config
  const [owned, setOwned] = useState<OwnedDocument | null>(null)

  useLayoutEffect(() => {
    if (!ydoc || !documentId) return
    const doc = createPageDocument({
      ydoc,
      registry: schemaRegistry,
      documentId,
      documentTypeRegistry,
    })
    setOwned({ doc, ydoc, documentId })
    return () => {
      scheduleAfterDomUpdate(() => doc.destroy())
    }
  }, [ydoc, documentId, schemaRegistry, documentTypeRegistry])

  return owned?.ydoc === ydoc && owned.documentId === documentId
    ? owned.doc
    : null
}
