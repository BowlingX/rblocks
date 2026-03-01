'use client'

import '@rblocks/core/style.css'
import { Editor } from '@rblocks/core/editor'
import { ThemeProvider } from '@rblocks/core/ui/theme'
import { useMemo } from 'react'
import { createExampleDoc } from '../lib/example-document'
import { componentRegistry } from '../lib/registry'

export default function EditorPage() {
  const doc = useMemo(() => createExampleDoc().doc, [])

  return (
    <ThemeProvider>
      <Editor registry={componentRegistry} doc={doc} />
    </ThemeProvider>
  )
}
