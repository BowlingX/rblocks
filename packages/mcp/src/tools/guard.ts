import type { McpServer } from '@modelcontextprotocol/server'

import { toolFailureText } from './failure-text.js'
import { errorResult } from './result.js'

type ToolCallbackLike = (...args: never[]) => unknown

export function guardToolCallback(name: string, cb: ToolCallbackLike) {
  return async (...args: never[]) => {
    try {
      return await cb(...args)
    } catch (error) {
      console.error('[mcp]', name, error)
      return errorResult(toolFailureText(name, error))
    }
  }
}

export class ToolServer {
  constructor(private readonly server: McpServer) {}

  readonly registerTool = ((
    name: string,
    config: never,
    cb: ToolCallbackLike,
  ) =>
    this.server.registerTool(
      name,
      config,
      guardToolCallback(name, cb) as never,
    )) as McpServer['registerTool']
}
