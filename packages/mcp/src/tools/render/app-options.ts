export interface McpAppOptions {
  /** Public URL of the mounted `@rblocks/mcp/app` page, framed by the preview resource. */
  url: string
  /** Public URL of the editor, for preview deep links. */
  editorUrl: string
  /** Signs the nonces the preview page verifies at `verifyPath`; at least 16 characters. */
  secret: string
  /** Where the host mounts `createMcpAppVerifyHandler`, relative to the app origin; defaults to `MCP_APP_VERIFY_PATH`. */
  verifyPath?: string
  /** How long the framed page may take to load and speak before the preview falls back to a link card; 15 s by default. */
  watchdogMs?: number
}

/** Default mount of `createMcpAppVerifyHandler`, relative to the app origin. */
export const MCP_APP_VERIFY_PATH = '/api/rblocks/mcp-app/verify'

export type ResolvedMcpAppOptions = McpAppOptions & { verifyPath: string }

const MIN_SECRET_LENGTH = 16

export function validateAppOptions(app: McpAppOptions): ResolvedMcpAppOptions {
  const url = new URL(app.url)
  const verifyPath = app.verifyPath ?? MCP_APP_VERIFY_PATH
  if (!verifyPath.startsWith('/')) {
    throw new Error(
      `The MCP app verify path must start with "/": ${verifyPath}`,
    )
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error(`The MCP app URL must be http(s): ${app.url}`)
  }
  if (app.secret.length < MIN_SECRET_LENGTH) {
    throw new Error(
      `The MCP app secret must be at least ${MIN_SECRET_LENGTH} characters.`,
    )
  }
  if (app.watchdogMs !== undefined && !(app.watchdogMs > 0)) {
    throw new Error('The MCP app watchdog must be a positive number of ms.')
  }
  return {
    url: url.href,
    editorUrl: new URL(app.editorUrl).href,
    secret: app.secret,
    verifyPath,
    ...(app.watchdogMs === undefined ? {} : { watchdogMs: app.watchdogMs }),
  }
}
