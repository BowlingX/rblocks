// FIXME: duplicates the ext-apps constants because its .d.ts re-exports them from an
// extensionless "./types", which NodeNext cannot resolve during declaration emit;
// protocol.spec.ts pins the values. Import them once this is released:
// https://github.com/modelcontextprotocol/ext-apps/pull/705

export const UI_PROTOCOL_VERSION = '2026-01-26'

export const UI_METHODS = {
  initialize: 'ui/initialize',
  initialized: 'ui/notifications/initialized',
  toolResult: 'ui/notifications/tool-result',
  sizeChanged: 'ui/notifications/size-changed',
  hostContextChanged: 'ui/notifications/host-context-changed',
  requestDisplayMode: 'ui/request-display-mode',
  openLink: 'ui/open-link',
  teardown: 'ui/resource-teardown',
  callTool: 'tools/call',
  ping: 'ping',
} as const

export type UiMethods = typeof UI_METHODS
