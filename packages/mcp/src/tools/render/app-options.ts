export interface McpAppOptions {
  /** Public URL of the mounted `@rblocks/mcp/app` page, framed by the preview resource. */
  url: string
  /** Public URL of the editor, for preview deep links. */
  editorUrl: string
}

export function validateAppOptions(app: McpAppOptions): McpAppOptions {
  const url = new URL(app.url)
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error(`The MCP app URL must be http(s): ${app.url}`)
  }
  return { url: url.href, editorUrl: new URL(app.editorUrl).href }
}
