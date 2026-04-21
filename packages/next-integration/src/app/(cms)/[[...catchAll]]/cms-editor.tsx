'use client'

import { useMemo } from 'react'

import {
  createExternalDataStore,
  type ResolveAction,
  useDocument,
} from '@rblocks/core/cms'
import { Editor } from '@rblocks/core/editor'

import { createExampleDocument } from '@/lib/cms/example'
import { componentRegistry } from '@/lib/cms/registry'

interface CmsEditorProps {
  resolve: ResolveAction
}

export function CmsEditor({ resolve }: CmsEditorProps) {
  const { document: ydoc, synced } = useDocument()

  const { doc, externalDataStore } = useMemo(() => {
    if (!ydoc || !synced) return {}

    const { doc: exampleDoc } = createExampleDocument(ydoc)
    if (!exampleDoc) return {}

    return {
      doc: exampleDoc,
      externalDataStore: createExternalDataStore({ doc: exampleDoc, resolve }),
    }
  }, [ydoc, resolve, synced])

  if (!synced || !doc) {
    return null
  }

  return (
    <Editor
      registry={componentRegistry}
      doc={doc}
      externalDataStore={externalDataStore}
    />
  )
}
