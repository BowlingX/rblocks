'use client'

import { useEffect, useState } from 'react'

import {
  type FetchedDocument,
  type FetchOptions,
  fetchDocumentBySlug,
} from '../fetch.js'

interface FetchAndInspectProps {
  slug: string
  options?: FetchOptions
}

/**
 * Test wrapper for stories that verify `fetchDocumentBySlug` end-to-end via
 * msw. Renders the resolved variant key, the root-node count, and the first
 * node's title (if any) so play() can assert on them.
 */
export function FetchAndInspect({ slug, options }: FetchAndInspectProps) {
  const [state, setState] = useState<
    | { kind: 'loading' }
    | { kind: 'loaded'; doc: FetchedDocument }
    | { kind: 'empty' }
    | { kind: 'error'; message: string }
  >({ kind: 'loading' })

  useEffect(() => {
    let alive = true
    fetchDocumentBySlug(slug, options)
      .then((doc) => {
        if (!alive) return null
        setState(doc ? { kind: 'loaded', doc } : { kind: 'empty' })
        return null
      })
      .catch((err: unknown) => {
        if (!alive) return null
        setState({
          kind: 'error',
          message: err instanceof Error ? err.message : String(err),
        })
        return null
      })
    return () => {
      alive = false
    }
  }, [slug, options])

  if (state.kind === 'loading') return <div data-testid="status">Loading…</div>
  if (state.kind === 'empty') return <div data-testid="status">No page</div>
  if (state.kind === 'error') {
    return <div data-testid="status">Error: {state.message}</div>
  }

  const firstNode = state.doc.staticDoc.root[0]
  const firstTitle =
    typeof firstNode?.props['title'] === 'string'
      ? firstNode.props['title']
      : ''

  return (
    <article>
      <header>
        <span data-testid="resolved-variant">{state.doc.variant.rowId}</span>{' '}
        <span data-testid="resolved-display-name">
          {state.doc.variant.displayName}
        </span>
      </header>
      <div data-testid="node-count">{state.doc.staticDoc.root.length}</div>
      <h1 data-testid="first-node-title">{firstTitle}</h1>
      <pre data-testid="metadata">
        {JSON.stringify(state.doc.metadata ?? {})}
      </pre>
    </article>
  )
}
