import {
  ASSET_REFERENCE_SCHEMA_ID,
  AUTHORED_ASSET_KEYS,
  ITEM_REFERENCE_SCHEMA_ID,
  LINK_REFERENCE_SCHEMA_ID,
} from '@rblocks/core/fields'
import {
  PROSEMIRROR_DOC_SCHEMA_ID,
  PROSEMIRROR_NODE_SCHEMA_ID,
} from '@rblocks/core/schema'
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
  [PROSEMIRROR_DOC_SCHEMA_ID]: {
    description:
      'A ProseMirror document. This field accepts a restricted subset: copy the `example` from the `richText` entry whose `path` names the prop being written, and respect its `singleBlock` and `headingLevels`.',
  },
  [PROSEMIRROR_NODE_SCHEMA_ID]: {
    description: 'A node of a ProseMirror document.',
  },
  [ASSET_REFERENCE_SCHEMA_ID]: {
    description:
      'An asset reference. Write the field as an asset id from find_assets: `"<id>"` or `{ "id": "<id>", … }`. edit_document fills `$asset` and `kind` from the library row. Beside the id you may set the properties listed here. `metadata` is one flat object keyed by the metadata keys listed under `overridable` for the path in `references`; a nested key is written as its dot path, e.g. `"credit.author"`; validated by its `schema`; refused where there is none. Anything else you send is dropped. `references` lists the paths that take one.',
    keep: AUTHORED_ASSET_KEYS,
  },
  [LINK_REFERENCE_SCHEMA_ID]: {
    description:
      'How a page link is stored, not what to write. Write the field as a page row id from find_documents and edit_document builds this from the row; `references` lists the paths that take one.',
  },
}

const ITEM_STUB: StubDef = {
  description:
    'How an item reference is stored, not what to write. Write the field as an item id from find_collection_items of the collection its `references` entry names, or null.',
}

const ITEM_PREFIX = `${ITEM_REFERENCE_SCHEMA_ID}_`

function stubOf(id: string, items: boolean) {
  return STUBS[id] ?? (items && id.startsWith(ITEM_PREFIX) ? ITEM_STUB : null)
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

/** Replaces the stored shape of reference and richtext definitions with what to write; item references only with `items`. */
export function stubSchemaDefs(schema: JsonObject, { items = false } = {}) {
  const defs = schema['$defs']
  if (!isJsonObject(defs)) return schema
  const stubs = Object.entries(defs).flatMap(([id, def]) => {
    const stub = stubOf(id, items)
    return stub ? [[id, stubbed(def, stub)] as const] : []
  })
  if (stubs.length === 0) return schema
  return { ...schema, $defs: { ...defs, ...Object.fromEntries(stubs) } }
}
