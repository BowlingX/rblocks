import { z } from 'zod'

import { STUBBABLE_SCHEMA_IDS, stubSchemaDefs } from './stub-defs.js'

/** The app's `assetMetadataSchema`, the same object the editor's form is built from. */
export type McpAssetMetadataSchema = z.ZodObject<z.ZodRawShape>

/**
 * Result data, not an input schema: `registerTool` converts Zod with no hook to
 * stub recursive `$defs`, which would inline them into every `tools/list`.
 */
export function projectAssetMetadataSchema(
  schema: McpAssetMetadataSchema,
): Record<string, unknown> {
  return stubSchemaDefs(
    z.toJSONSchema(schema, { io: 'input' }),
    STUBBABLE_SCHEMA_IDS,
  )
}
