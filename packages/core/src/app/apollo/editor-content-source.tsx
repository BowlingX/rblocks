'use client'

import { createContext, use } from 'react'

import type { ContentSource } from '#content/source.js'

export const DEFAULT_GRAPHQL_URL = '/api/graphql'

/** The editor's GraphQL endpoint as a content source, authenticated by the session cookie. */
export function editorContentSource(endpoint: string): ContentSource {
  return { endpoint, fetchInit: { credentials: 'include' } }
}

export const EditorContentSourceContext = createContext<ContentSource>(
  editorContentSource(DEFAULT_GRAPHQL_URL),
)

/** A content source for `@rblocks/core/content` clients that act as the signed-in editor. */
export function useEditorContentSource() {
  return use(EditorContentSourceContext)
}
