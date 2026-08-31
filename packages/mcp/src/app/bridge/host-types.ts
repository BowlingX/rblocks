// FIXME: mirrors the slice of the ext-apps types the preview reads (McpUiHostContext,
// tool-result params) because its .d.ts re-exports them from an extensionless "./types",
// which NodeNext cannot resolve during declaration emit. Alias the SDK types once this
// is released: https://github.com/modelcontextprotocol/ext-apps/pull/705

export type DisplayMode = 'inline' | 'fullscreen' | 'pip'

export interface HostContext {
  locale?: string
  theme?: 'light' | 'dark'
  displayMode?: DisplayMode
  availableDisplayModes?: DisplayMode[]
  containerDimensions?: {
    height?: number
    maxHeight?: number
    width?: number
    maxWidth?: number
  }
}

export interface ToolResultParams {
  content?: unknown
  structuredContent?: unknown
  isError?: boolean
  _meta?: Record<string, unknown>
}
