'use client'

import {
  createExternalDataStore,
  type ResolveAction,
  useDocument,
} from '@rblocks/core/cms'
import { Editor } from '@rblocks/core/editor'
import { useMemo } from 'react'
import { createExampleDocument } from '@/lib/cms/example'
import { componentRegistry } from '@/lib/cms/registry'

interface CmsEditorProps {
  resolve: ResolveAction
}

export function CmsEditor({ resolve }: CmsEditorProps) {
  const { document: ydoc, synced } = useDocument()

  const { doc, externalDataStore } = useMemo(() => {
    if (!ydoc || !synced) return {}

    const { doc } = createExampleDocument(ydoc)
    if (!doc) return {}

    const externalDataStore = createExternalDataStore({ doc, resolve })
    return { doc, externalDataStore }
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
