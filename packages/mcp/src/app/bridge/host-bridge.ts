import type { App } from '@modelcontextprotocol/ext-apps'

import type { DisplayMode } from './host-types.js'

export type CallToolResult = Awaited<ReturnType<App['callServerTool']>>

export interface HostBridge {
  callTool: (
    name: string,
    args: Record<string, unknown>,
    signal?: AbortSignal,
  ) => Promise<CallToolResult>
  requestDisplayMode: (mode: DisplayMode) => Promise<DisplayMode>
  openLink: (url: string) => Promise<void>
  reportSize: (size: { width: number; height: number }) => void
}

export type BridgeApp = Pick<
  App,
  'callServerTool' | 'requestDisplayMode' | 'openLink' | 'sendSizeChanged'
>

export function createHostBridge(app: BridgeApp): HostBridge {
  return {
    callTool: (name, args, signal) =>
      app.callServerTool(
        { name, arguments: args },
        signal ? { signal } : undefined,
      ),
    requestDisplayMode: async (mode) =>
      (await app.requestDisplayMode({ mode })).mode as DisplayMode,
    openLink: async (url) => {
      await app.openLink({ url })
    },
    reportSize: (size) => {
      void app.sendSizeChanged(size)
    },
  }
}
