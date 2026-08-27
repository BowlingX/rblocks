import type { ToolServer } from '#tools/guard.js'

import { PREVIEW_RESOURCE_URI } from './ui-meta.js'

const MCP_APP_MIME_TYPE = 'text/html;profile=mcp-app'

function previewResourceMeta(appOrigin: string) {
  return { ui: { csp: { frameDomains: [appOrigin] }, prefersBorder: true } }
}

/** Hosts read `_meta` from the listing or the read result, so both carry it. */
export function registerPreviewResource(
  server: ToolServer,
  html: string,
  appOrigin: string,
) {
  const _meta = previewResourceMeta(appOrigin)
  server.registerResource(
    'preview_app',
    PREVIEW_RESOURCE_URI,
    {
      title: 'Preview app',
      description:
        'Renders documents and components for render_document and preview_component.',
      mimeType: MCP_APP_MIME_TYPE,
      _meta,
    },
    () => ({
      contents: [
        {
          uri: PREVIEW_RESOURCE_URI,
          mimeType: MCP_APP_MIME_TYPE,
          text: html,
          _meta,
        },
      ],
    }),
  )
}
