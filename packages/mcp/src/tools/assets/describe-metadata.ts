import { z } from 'zod'

import type { ToolServer } from '../guard.js'

import { jsonResult } from '../result.js'

const DESCRIPTION = [
  'Describe the custom metadata fields this project defines on an asset, as a',
  'JSON Schema. These are the keys `update_asset` accepts under',
  '`customMetadata`; alt text and tags are separate and always available.',
].join(' ')

const OutputSchema = z.object({
  customMetadata: z
    .record(z.string(), z.unknown())
    .describe('JSON Schema of the custom fields this project defines.'),
})

export function registerAssetMetadataTool(
  server: ToolServer,
  metaSchema: Record<string, unknown>,
) {
  server.registerTool(
    'describe_asset_metadata',
    {
      title: 'Describe asset metadata',
      description: DESCRIPTION,
      outputSchema: OutputSchema,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    () => jsonResult({ customMetadata: metaSchema }),
  )
}
