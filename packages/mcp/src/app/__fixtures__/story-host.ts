import { AppBridge } from '@modelcontextprotocol/ext-apps/app-bridge'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'

import type { DisplayMode, HostContext } from '#app/bridge/host-types.js'
import type { RenderTarget } from '#tools/render/target.js'

import { storyDocument } from './story-document.jsx'
import { componentTarget } from './targets.js'

type ToolResult = Awaited<ReturnType<NonNullable<AppBridge['oncalltool']>>>

export { errorResult } from '#tools/result.js'
type SizeChange = Parameters<NonNullable<AppBridge['onsizechange']>>[0]

export function documentResult(deleted = false): ToolResult {
  return {
    content: [],
    structuredContent: { document: storyDocument, deleted },
  }
}

export function refreshResult(
  render: { target: RenderTarget; document: unknown; deleted?: boolean } | null,
): ToolResult {
  return {
    content: [],
    structuredContent: {
      render: render && { deleted: false, ...render },
    },
  }
}

export function targetResult(
  target: RenderTarget = componentTarget(),
): ToolResult {
  return {
    content: [{ type: 'text', text: `Preview of "${target.name}"` }],
    structuredContent: target,
  }
}

export interface StoryHostOptions {
  hostContext?: HostContext
  answer?: (name: string) => ToolResult
}

let hosts = 0

/** The host half of the MCP Apps protocol, linked to the app in memory instead of through a frame. */
export async function createStoryHost({
  hostContext,
  answer = () => documentResult(),
}: StoryHostOptions = {}) {
  const [hostTransport, appTransport] = InMemoryTransport.createLinkedPair()
  const host = new AppBridge(
    null,
    { name: 'story-host', version: '0.0.0' },
    {},
    {
      hostContext: {
        displayMode: 'inline',
        availableDisplayModes: ['inline', 'fullscreen'],
        ...hostContext,
      },
    },
  )
  const sizes: SizeChange[] = []
  const toolCalls: string[] = []
  const toolArguments = new Map<string, Record<string, unknown> | undefined>()
  const displayModes: DisplayMode[] = []
  const links: string[] = []
  const initialized = new Promise<void>((resolve) => {
    host.oninitialized = () => resolve()
  })
  host.addEventListener('sizechange', (params) => {
    sizes.push(params)
  })
  host.oncalltool = async ({ name, arguments: args }) => {
    toolCalls.push(name)
    toolArguments.set(name, args)
    if (name === 'preview_nonce') {
      return { content: [], structuredContent: { nonce: 'story' } }
    }
    return answer(name)
  }
  host.onrequestdisplaymode = async ({ mode }) => {
    displayModes.push(mode)
    return { mode }
  }
  host.onopenlink = async ({ url }) => {
    links.push(url)
    return {}
  }
  await host.connect(hostTransport)
  hosts += 1
  return {
    id: hosts,
    appTransport,
    initialized,
    sizes,
    toolCalls,
    toolArguments,
    displayModes,
    links,
    sendToolResult: (result: ToolResult) => host.sendToolResult(result),
    close: () => host.close(),
  }
}

type StoryHost = Awaited<ReturnType<typeof createStoryHost>>

export function hostOf(loaded: Record<string, unknown>) {
  return loaded['host'] as StoryHost
}

/** The story's host once the app has completed the handshake with it. */
export async function readyHost(loaded: Record<string, unknown>) {
  const host = hostOf(loaded)
  await host.initialized
  return host
}
