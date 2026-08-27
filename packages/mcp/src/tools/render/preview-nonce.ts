import { z } from 'zod'

import type { ToolServer } from '#tools/guard.js'

import { jsonResult } from '#tools/result.js'

import { mintPreviewNonce } from './nonce.js'
import { registerAppOnlyTool } from './ui-meta.js'

const OutputSchema = z.object({ nonce: z.string() })

/** Proves to the preview page that its parent is connected to this server. */
export function registerPreviewNonceTool(server: ToolServer, secret: string) {
  registerAppOnlyTool(
    server,
    'preview_nonce',
    {
      title: 'Preview nonce',
      description:
        'Used by the preview app to prove it is embedded by an MCP client of this server. Not for the model.',
      outputSchema: OutputSchema,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    () => jsonResult({ nonce: mintPreviewNonce(secret) }, 'Nonce issued.'),
  )
}
