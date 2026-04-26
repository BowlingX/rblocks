'use client'

import { useMemo, useState } from 'react'

import {
  useHocuspocusProvider,
  useHocuspocusEvent,
} from '@hocuspocus/provider-react'
import { createExternalDataStore, type ResolveAction } from '@rblocks/core/cms'
import { Editor } from '@rblocks/core/editor'

import { createExampleDocument } from '@/lib/cms/example'
import { componentRegistry } from '@/lib/cms/registry'

interface CmsEditorProps {
  resolve: ResolveAction
}

export function CmsEditor({ resolve }: CmsEditorProps) {
  const provider = useHocuspocusProvider()

  const [synced, setSynced] = useState(false)
  const ydoc = provider.document

  useHocuspocusEvent('synced', () => {
    setSynced(true)
  })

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
