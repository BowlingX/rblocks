export const PREVIEW_RESOURCE_URI = 'ui://rblocks/preview'

type UiVisibility = 'model' | 'app'

/** MCP Apps binding: the host renders `resourceUri` when this tool answers. */
export function uiToolMeta(visibility: UiVisibility[]) {
  return { ui: { resourceUri: PREVIEW_RESOURCE_URI, visibility } }
}
