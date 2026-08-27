export interface McpAppOptions {
  /** Public URL of the mounted `@rblocks/mcp/app` page, framed by the preview resource. */
  url: string
  /** Public URL of the editor, for preview deep links. */
  editorUrl: string
  /** Signs the nonces the preview page verifies at `MCP_APP_VERIFY_PATH`; at least 16 characters. */
  secret: string
}

/** Where the host app mounts `createMcpAppVerifyHandler`, relative to the app origin. */
export const MCP_APP_VERIFY_PATH = '/api/mcp-app/verify'

const MIN_SECRET_LENGTH = 16

export function validateAppOptions(app: McpAppOptions): McpAppOptions {
  const url = new URL(app.url)
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error(`The MCP app URL must be http(s): ${app.url}`)
  }
  if (app.secret.length < MIN_SECRET_LENGTH) {
    throw new Error(
      `The MCP app secret must be at least ${MIN_SECRET_LENGTH} characters.`,
    )
  }
  return {
    url: url.href,
    editorUrl: new URL(app.editorUrl).href,
    secret: app.secret,
  }
}
