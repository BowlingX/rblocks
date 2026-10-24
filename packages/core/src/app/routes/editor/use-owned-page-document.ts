'use client'

import { useLayoutEffect, useState } from 'react'

import type * as Y from 'yjs'

import type { WorkspaceConfigValue } from '#app/workspace-config.jsx'

import {
  type PageDocument,
  type SchemaRegistry,
  createPageDocument,
} from '#cms'
import { scheduleAfterDomUpdate } from '#editor/utils.js'

type OwnedDocumentConfig = Pick<
  WorkspaceConfigValue,
  'schemaRegistry' | 'documentTypeRegistry'
>

interface OwnedDocument {
  doc: PageDocument<SchemaRegistry>
  inputs: readonly unknown[]
}

const sameInputs = (a: readonly unknown[], b: readonly unknown[]) =>
  a.every((value, index) => Object.is(value, b[index]))

/**
 * The page document over `ydoc`, created on commit so a render React discards leaves no observers behind.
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
    setOwned({
      doc,
      inputs: [ydoc, documentId, schemaRegistry, documentTypeRegistry],
    })
    return () => {
      scheduleAfterDomUpdate(() => doc.destroy())
    }
  }, [ydoc, documentId, schemaRegistry, documentTypeRegistry])

  const inputs = [ydoc, documentId, schemaRegistry, documentTypeRegistry]
  return owned && sameInputs(owned.inputs, inputs) ? owned.doc : null
}
