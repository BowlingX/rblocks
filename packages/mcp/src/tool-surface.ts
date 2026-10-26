import {
  InMemoryServerEventBus,
  type ServerNotifier,
} from '@modelcontextprotocol/server'
import { processShared } from '@rblocks/core/internal/utils/process-shared.js'

interface ToolSurface {
  bus: InMemoryServerEventBus
  fingerprint: string | null
}

/**
 * The change events of the MCP endpoint at `resource`, one per process: a
 * `subscriptions/listen` stream opened on a handler that Next.js dev rebuilds
 * after a schema change hears what the rebuilt handler announces.
 */
export function toolSurfaceOf(resource: string) {
  return processShared('mcp-tool-surface', resource, (): ToolSurface => ({
    bus: new InMemoryServerEventBus(),
    fingerprint: null,
  }))
}

/** Announces `notifications/tools/list_changed` when `fingerprint` names other tools than the handler built before for `surface`. */
export function announceTools(
  surface: ToolSurface,
  notify: ServerNotifier,
  fingerprint: string,
) {
  if (surface.fingerprint !== null && surface.fingerprint !== fingerprint) {
    notify.toolsChanged()
  }
  surface.fingerprint = fingerprint
}
