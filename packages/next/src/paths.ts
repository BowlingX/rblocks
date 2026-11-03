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
  discovery: string
  editor: string
  mcpApp: string
  native: string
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
  discovery: 'discovery',
  editor: 'editor',
  mcpApp: 'mcp-app',
  native: 'native',
  reauthCallback: REAUTH_CALLBACK_SEGMENT,
} as const

interface WellKnownRewrite {
  /** The public path under `/.well-known`. */
  source: string
  /** The API route that answers it. */
  target: 'protectedResource' | 'discovery'
  /** Also rewrites every path below `source`, appended to the target. */
  nested: boolean
}

/** The `/.well-known` documents the API route answers through a `beforeFiles` rewrite. */
export const WELL_KNOWN_REWRITES: readonly WellKnownRewrite[] = [
  {
    source: '/.well-known/oauth-protected-resource',
    target: 'protectedResource',
    nested: true,
  },
  { source: '/.well-known/rblocks', target: 'discovery', nested: false },
]

/** Whether `pathname` is one of the rewritten `/.well-known` documents. */
export function isWellKnownPath(pathname: string) {
  return WELL_KNOWN_REWRITES.some(
    ({ source, nested }) =>
      pathname === source || (nested && pathname.startsWith(`${source}/`)),
  )
}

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
    discovery: `${api}/${SEGMENTS.discovery}`,
    editor: `${pages}/${SEGMENTS.editor}`,
    mcpApp: `${pages}/${SEGMENTS.mcpApp}`,
    native: `${pages}/${SEGMENTS.native}`,
    editorManifest: `${pages}/${SEGMENTS.editor}/manifest.webmanifest`,
    reauthCallback: `${pages}/${SEGMENTS.editor}/${SEGMENTS.reauthCallback}`,
  }
}
