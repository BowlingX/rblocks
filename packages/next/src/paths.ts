import { REAUTH_CALLBACK_SEGMENT } from '@rblocks/core/auth-actions'

export interface PathsInput {
  api?: string
  pages?: string
}

export interface Paths {
  api: string
  pages: string
  mcp: string
  mcpAppVerify: string
  revalidate: string
  lookup: string
  preview: string
  protectedResource: string
  editor: string
  mcpApp: string
  editorManifest: string
  reauthCallback: string
}

export const SEGMENTS = {
  mcp: 'mcp',
  mcpAppVerify: 'mcp-app/verify',
  revalidate: 'revalidate',
  lookup: 'lookup',
  preview: 'preview',
  protectedResource: 'oauth-protected-resource',
  editor: 'editor',
  mcpApp: 'mcp-app',
  reauthCallback: REAUTH_CALLBACK_SEGMENT,
} as const

export const PROTECTED_RESOURCE_WELL_KNOWN =
  '/.well-known/oauth-protected-resource'

function prefix(value: string) {
  const trimmed = value.replace(/\/+$/u, '')
  if (!trimmed.startsWith('/')) {
    throw new Error(`rblocks paths must start with "/": ${value}`)
  }
  return trimmed
}

export function resolvePaths(input: PathsInput = {}): Paths {
  const api = prefix(input.api ?? '/api/rblocks')
  const pages = prefix(input.pages ?? '/rblocks')
  return {
    api,
    pages,
    mcp: `${api}/${SEGMENTS.mcp}`,
    mcpAppVerify: `${api}/${SEGMENTS.mcpAppVerify}`,
    revalidate: `${api}/${SEGMENTS.revalidate}`,
    lookup: `${api}/${SEGMENTS.lookup}`,
    preview: `${api}/${SEGMENTS.preview}`,
    protectedResource: `${api}/${SEGMENTS.protectedResource}`,
    editor: `${pages}/${SEGMENTS.editor}`,
    mcpApp: `${pages}/${SEGMENTS.mcpApp}`,
    editorManifest: `${pages}/${SEGMENTS.editor}/manifest.webmanifest`,
    reauthCallback: `${pages}/${SEGMENTS.editor}/${SEGMENTS.reauthCallback}`,
  }
}
