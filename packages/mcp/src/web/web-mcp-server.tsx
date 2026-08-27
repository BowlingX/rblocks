'use client'

import { Suspense, lazy, useState } from 'react'

const EditorTools = lazy(() =>
  import('#web/editor-tools.jsx').then((m) => ({ default: m.EditorTools })),
)

export interface WebMcpServerProps {
  /** Replaces the session's `content_write` check; hosts without an auth client decide themselves. */
  canEdit?: boolean
}

function hasModelContext() {
  return typeof document !== 'undefined' && 'modelContext' in document
}

/** Exposes the editor as WebMCP tools; mount inside the editor's contexts (a child of `Main` or `Editor`). Renders nothing without `document.modelContext`. */
export function WebMcpServer(props: WebMcpServerProps) {
  const [available] = useState(hasModelContext)
  return available ? (
    <Suspense fallback={null}>
      <EditorTools {...props} />
    </Suspense>
  ) : null
}
