import { storyComponentRegistry } from '@rblocks/core/editor/stories/dnd.story-fixtures.jsx'

import type { McpAppConfig } from '#app/config-context.js'

import { MCP_APP_VERIFY_PATH } from '#tools/render/app-options.js'

export const storyAppConfig: McpAppConfig = {
  renderer: { registry: storyComponentRegistry },
  editorUrl: '/editor',
  verifyUrl: MCP_APP_VERIFY_PATH,
}
