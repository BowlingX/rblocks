import {
  ASSET_REFERENCE_SCHEMA_ID,
  AUTHORED_ASSET_KEYS,
  LINK_REFERENCE_SCHEMA_ID,
} from '@rblocks/core/fields'
import { PROSEMIRROR_NODE_SCHEMA_ID } from '@rblocks/core/schema'
import { pick } from 'es-toolkit/compat'

type JsonObject = Record<string, unknown>

function isJsonObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

interface StubDef {
  description: string
  /** Properties to carry over from the real definition. */
  keep?: readonly string[]
}

const STUBS: Record<string, StubDef> = {
  [PROSEMIRROR_NODE_SCHEMA_ID]: {
    description:
      'A ProseMirror document. This field accepts a restricted subset of it — copy the `example` from the `richText` entry whose `path` names the prop being written, and respect its `singleBlock` and `headingLevels`.',
  },
  [ASSET_REFERENCE_SCHEMA_ID]: {
    description:
      'An asset reference. Write the prop as an asset id from find_assets: `"<id>"` or `{ "id": "<id>", … }`. edit_document fills `$asset`, `kind`, `width`, `height` and `thumbhash` from the library row. Beside the id you may set `alt` (alt text for this placement) and, on images, `priority` (above the fold) and `image` (crop, focal point and orientation for this placement). Anything else you send is dropped. `references` lists the paths that take one.',
    keep: AUTHORED_ASSET_KEYS,
  },
  [LINK_REFERENCE_SCHEMA_ID]: {
    description:
      'How a page link is stored, not what to write. Write the prop as a page row id from find_documents and edit_document builds this from the row; `references` lists the paths that take one.',
  },
}

/** Every definition whose body a caller never authors in full. */
export const STUBBABLE_SCHEMA_IDS = Object.keys(STUBS)

function stubbed(def: unknown, { description, keep }: StubDef) {
  const source = isJsonObject(def) ? def['properties'] : null
  const properties = keep && isJsonObject(source) ? pick(source, keep) : {}
  return {
    type: 'object',
    description,
    ...(Object.keys(properties).length > 0 ? { properties } : {}),
  }
}

export function stubSchemaDefs(schema: JsonObject, ids: string[]) {
  const defs = schema['$defs']
  if (!isJsonObject(defs)) return schema
  const stub = ids.filter((id) => id in defs && STUBS[id])
  if (stub.length === 0) return schema
  return {
    ...schema,
    $defs: {
      ...defs,
      ...Object.fromEntries(
        stub.map((id) => [id, stubbed(defs[id], STUBS[id]!)]),
      ),
    },
  }
}
