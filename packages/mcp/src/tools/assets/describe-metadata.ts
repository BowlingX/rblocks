import * as z from 'zod'

import type { ToolServer } from '#tools/guard.js'

import { jsonResult } from '#tools/result.js'

const DESCRIPTION = [
  'Describe the custom asset metadata fields this project defines, as a JSON',
  'Schema: the keys update_asset accepts under `customMetadata`. Alt text and',
  'tags are separate and always available.',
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
