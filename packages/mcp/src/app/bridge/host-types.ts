export type DisplayMode = 'inline' | 'fullscreen' | 'pip'

/** The slice of the MCP Apps host context the preview reads; the SDK's own types do not resolve under NodeNext. */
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
}
