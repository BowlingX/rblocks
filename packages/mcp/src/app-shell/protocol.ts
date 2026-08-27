export const UI_PROTOCOL_VERSION = '2026-01-26'

export const UI_METHODS = {
  initialize: 'ui/initialize',
  initialized: 'ui/notifications/initialized',
  toolResult: 'ui/notifications/tool-result',
  sizeChanged: 'ui/notifications/size-changed',
  openLink: 'ui/open-link',
  teardown: 'ui/resource-teardown',
  ping: 'ping',
} as const

export type UiMethods = typeof UI_METHODS
