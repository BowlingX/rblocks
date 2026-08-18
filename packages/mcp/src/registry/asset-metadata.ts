import { z } from 'zod'

import { stubSchemaDefs } from './stub-defs.js'

export type McpAssetMetadataSchema = z.ZodObject<z.ZodRawShape>

/**
 * Result data, not an input schema: `registerTool` converts Zod with no hook to
 * stub recursive `$defs`, which would inline them into every `tools/list`.
 */
export function projectAssetMetadataSchema(schema: McpAssetMetadataSchema) {
  return stubSchemaDefs(z.toJSONSchema(schema, { io: 'input' }))
}
