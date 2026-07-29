import type { ToolServer } from '../guard.js'

import { jsonResult } from '../result.js'

const DESCRIPTION = [
  'Describe the custom metadata fields this project defines on an asset, as a',
  'JSON Schema. These are the keys `update_asset` accepts under',
  '`customMetadata`; alt text and tags are separate and always available.',
].join(' ')

export function registerAssetMetadataTool(
  server: ToolServer,
  metaSchema: Record<string, unknown>,
) {
  server.registerTool(
    'describe_asset_metadata',
    {
      title: 'Describe asset metadata',
      description: DESCRIPTION,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    () => jsonResult({ customMetadata: metaSchema }),
  )
}
