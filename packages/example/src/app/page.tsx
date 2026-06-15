'use client'

import '@rblocks/core/style.css'
import { useMemo } from 'react'

import { LanguageProviderBase } from '@rblocks/core/app/intl'
import { Editor } from '@rblocks/core/editor'
import { ThemeProvider } from '@rblocks/core/ui/theme'

import { createExampleDoc } from '@/lib/example-document'
import { componentRegistry } from '@/lib/registry'

export default function EditorPage() {
  const doc = useMemo(() => createExampleDoc().doc, [])

  return (
    <ThemeProvider>
      <LanguageProviderBase>
        <Editor registry={componentRegistry} doc={doc} />
      </LanguageProviderBase>
    </ThemeProvider>
  )
}
