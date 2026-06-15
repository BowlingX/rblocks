'use client'

import { useActiveDocument } from './use-active-document.js'
import { useDocumentSwitchReset } from './use-document-switch-reset.js'

export function DocumentTransitionEffects() {
  const { doc, loading } = useActiveDocument()
  useDocumentSwitchReset(doc, loading)
  return null
}
