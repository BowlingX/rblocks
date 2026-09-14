import type { McpAppConfig } from '#app/config-context.js'

import { MCP_APP_VERIFY_PATH } from '#tools/render/app-options.js'

import { storyComponentRegistry } from './story-document.jsx'

export const storyAppConfig: McpAppConfig = {
  renderer: { registry: storyComponentRegistry },
  editorUrl: '/editor',
  verifyUrl: MCP_APP_VERIFY_PATH,
}
