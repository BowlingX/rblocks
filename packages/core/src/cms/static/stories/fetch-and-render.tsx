'use client'

import { useEffect, useState } from 'react'

import { failureMessage } from '#utils/failure-message.js'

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
type FetchState =
  | { kind: 'loading' }
  | { kind: 'loaded'; doc: FetchedDocument }
  | { kind: 'empty' }
  | { kind: 'error'; message: string }

const statusText = (state: Exclude<FetchState, { kind: 'loaded' }>) =>
  state.kind === 'error'
    ? `Error: ${state.message}`
    : { loading: 'Loading…', empty: 'No page' }[state.kind]

export function FetchAndInspect({ slug, options }: FetchAndInspectProps) {
  const [state, setState] = useState<FetchState>({ kind: 'loading' })

  useEffect(() => {
    let alive = true
    const settle = (next: FetchState) => {
      if (alive) setState(next)
    }
    fetchDocumentBySlug(slug, options).then(
      (doc) => settle(doc ? { kind: 'loaded', doc } : { kind: 'empty' }),
      (err: unknown) =>
        settle({
          kind: 'error',
          message: failureMessage(err),
        }),
    )
    return () => {
      alive = false
    }
  }, [slug, options])

  if (state.kind !== 'loaded') {
    return <div data-testid="status">{statusText(state)}</div>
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
