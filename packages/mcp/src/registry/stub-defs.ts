import {
  ASSET_REFERENCE_SCHEMA_ID,
  LINK_REFERENCE_SCHEMA_ID,
} from '@rblocks/core/fields'
import { PROSEMIRROR_NODE_SCHEMA_ID } from '@rblocks/core/schema'

type JsonObject = Record<string, unknown>

function isJsonObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

const DESCRIPTIONS: Record<string, string> = {
  [PROSEMIRROR_NODE_SCHEMA_ID]:
    'A ProseMirror document. This field accepts a restricted subset of it — copy the `example` from the `richText` entry whose `path` names the prop being written, and respect its `singleBlock` and `headingLevels`.',
  [ASSET_REFERENCE_SCHEMA_ID]:
    'How an asset reference is stored, not what to write. Write the prop as an asset id from find_assets and edit_document builds this from the library row; `references` lists the paths that take one.',
  [LINK_REFERENCE_SCHEMA_ID]:
    'How a page link is stored, not what to write. Write the prop as a page row id from find_documents and edit_document builds this from the row; `references` lists the paths that take one.',
}

/** Every definition whose body a caller never authors, so nothing is served twice. */
export const STUBBABLE_SCHEMA_IDS = Object.keys(DESCRIPTIONS)

export function stubSchemaDefs(schema: JsonObject, ids: string[]): JsonObject {
  const defs = schema['$defs']
  if (!isJsonObject(defs)) return schema
  const stub = ids.filter((id) => id in defs)
  if (stub.length === 0) return schema
  return {
    ...schema,
    $defs: {
      ...defs,
      ...Object.fromEntries(
        stub.map((id) => [
          id,
          { type: 'object', description: DESCRIPTIONS[id] },
        ]),
      ),
    },
  }
}
