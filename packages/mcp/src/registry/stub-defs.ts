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
  keep?: readonly string[]
}

const STUBS: Record<string, StubDef> = {
  [PROSEMIRROR_NODE_SCHEMA_ID]: {
    description:
      'A ProseMirror document. This field accepts a restricted subset: copy the `example` from the `richText` entry whose `path` names the prop being written, and respect its `singleBlock` and `headingLevels`.',
  },
  [ASSET_REFERENCE_SCHEMA_ID]: {
    description:
      'An asset reference. Write the field as an asset id from find_assets: `"<id>"` or `{ "id": "<id>", … }`. edit_document fills `$asset` and `kind` from the library row. Beside the id you may set `alt` (alt text for this placement), `caption` (replaces the caption derived from the asset or stored on it; `""` shows none, `null` inherits) and, on images, `priority` (above the fold), `image` (crop, focal point and orientation for this placement), `watermark` (`true` shows and `false` hides the watermark here whatever the asset says; `null` follows the asset), `watermarkPosition` (where the watermark sits here while it shows: nw, n, ne, e, se, s, sw or w; a position the server does not allow falls back to the default) and `metadata` (one flat object overriding the asset metadata keys listed under `overridable` for the path in `references`; a nested key is written as its dot path, e.g. `"credit.author"`; validated by its `schema`; refused where there is none). Anything else you send is dropped. `references` lists the paths that take one.',
    keep: AUTHORED_ASSET_KEYS,
  },
  [LINK_REFERENCE_SCHEMA_ID]: {
    description:
      'How a page link is stored, not what to write. Write the field as a page row id from find_documents and edit_document builds this from the row; `references` lists the paths that take one.',
  },
}

function stubbed(def: unknown, { description, keep }: StubDef) {
  const source = isJsonObject(def) ? def['properties'] : null
  const properties = keep && isJsonObject(source) ? pick(source, keep) : {}
  return {
    type: 'object',
    description,
    ...(Object.keys(properties).length > 0 ? { properties } : {}),
  }
}

export function stubSchemaDefs(schema: JsonObject) {
  const defs = schema['$defs']
  if (!isJsonObject(defs)) return schema
  const stub = Object.keys(STUBS).filter((id) => id in defs)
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
