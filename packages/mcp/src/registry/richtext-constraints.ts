import type {
  CMSFieldMeta,
  FieldPathVisit,
  RichTextFieldMeta,
  UnionScope,
} from '@rblocks/core/schema/meta'

import {
  collectFieldPaths,
  getFieldMeta,
  unionScopeOf,
} from '@rblocks/core/schema/meta'
import {
  ASSET_NODE_NAME,
  cellColors,
  HEADING_LEVELS,
  type LinkKind,
  linkKindsFor as linkKindsForAssets,
  LINK_MARK_NAME,
  resolveEnabledFeatures,
  TABLE_NODE_NAME,
} from '@rblocks/core/tiptap/schema'
import * as z from 'zod'

import {
  type OverridableConstraint,
  overridableConstraint,
} from './asset-overrides.js'

interface TablesConstraint {
  /** What the editor offers as a cell's `background`. */
  colors: readonly { label: string; value: string }[]
}

/** What a field accepts, and nothing more; decoupled from fields that exist only to be advertised. */
export interface RichTextSchemaConstraint extends UnionScope {
  /** Dot-separated path of the richtext field within the component's props; a `*` segment stands for any array index. */
  path: string
  /** Enabled editor features in toolbar order, or `'auto'` for all; an empty array disables all optional features. */
  features: RichTextFieldMeta['features'] | 'auto'
  /** Set when the field holds exactly one block of the given tag. */
  singleBlock?: RichTextFieldMeta['singleBlock']
  /** Asset kinds insertable as block nodes; absent when assets are disabled. */
  assetKinds?: readonly string[] | 'any'
  /** Absent where the field takes no tables. */
  tables?: TablesConstraint
  /** Only ever `false`: absent means per-placement image edits are allowed. */
  imageEdit?: false
  /** Set when an image placed here may override asset metadata through `metadata`. */
  overridable?: OverridableConstraint
}

export interface RichTextConstraint extends RichTextSchemaConstraint {
  /** Levels a heading may use here; absent when this field cannot hold one. */
  headingLevels?: readonly number[]
  /** Kinds the `link` mark may take here; absent when this field disables links. */
  linkKinds?: readonly LinkKind[]
  /**
   * A minimal document this field accepts, the shape to copy: node names
   * aren't derivable from `singleBlock` (tag `inline` → node `inlineSpan`).
   */
  example: unknown
}

const EXAMPLE_TEXT = 'Example text'
/** Not uuids, so copying them verbatim fails by name instead of hitting a real row. */
const EXAMPLE_ASSET_ID = '<assetId from find_assets>'
const EXAMPLE_ROW_ID = '<rowId from find_documents>'

const EXAMPLE_LINKS: Record<LinkKind, Record<string, unknown>> = {
  external: { kind: 'external', href: 'https://example.com' },
  document: { kind: 'document', document: EXAMPLE_ROW_ID },
  asset: { kind: 'asset', asset: EXAMPLE_ASSET_ID },
}

const exampleCell = (
  type: 'tableHeader' | 'tableCell',
  text: string,
  attrs?: Record<string, unknown>,
) => ({
  type,
  ...(attrs ? { attrs } : {}),
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
})

const exampleRow = (...content: ReturnType<typeof exampleCell>[]) => ({
  type: 'tableRow',
  content,
})

function exampleTable({ colors: [color] }: TablesConstraint) {
  return {
    type: TABLE_NODE_NAME,
    content: [
      exampleRow(
        exampleCell('tableHeader', 'Header cell'),
        exampleCell('tableHeader', 'Header cell'),
      ),
      exampleRow(
        exampleCell('tableCell', 'Cell'),
        color
          ? exampleCell('tableCell', 'Colored cell', {
              background: color.value,
            })
          : exampleCell('tableCell', 'Cell'),
      ),
      exampleRow(exampleCell('tableCell', 'Merged cell', { colspan: 2 })),
    ],
  }
}

function exampleDoc(
  singleBlock: RichTextFieldMeta['singleBlock'],
  accepts: { assets: boolean; tables: TablesConstraint | undefined },
  linkKinds: readonly LinkKind[] | undefined,
): unknown {
  const content = linkKinds
    ? linkKinds.map((kind) => ({
        type: 'text',
        text: `${kind} link`,
        marks: [{ type: LINK_MARK_NAME, attrs: EXAMPLE_LINKS[kind] }],
      }))
    : [{ type: 'text', text: EXAMPLE_TEXT }]
  if (singleBlock?.tag === 'inline') {
    return { type: 'doc', content: [{ type: 'inlineSpan', content }] }
  }
  if (singleBlock?.tag === 'heading') {
    return {
      type: 'doc',
      content: [{ type: 'heading', attrs: { level: 1 }, content }],
    }
  }
  const paragraph = { type: 'paragraph', content }
  if (singleBlock) return { type: 'doc', content: [paragraph] }
  const asset = {
    type: ASSET_NODE_NAME,
    attrs: { id: EXAMPLE_ASSET_ID, alt: 'Alt text' },
  }
  return {
    type: 'doc',
    content: [
      paragraph,
      ...(accepts.assets ? [asset] : []),
      ...(accepts.tables ? [exampleTable(accepts.tables)] : []),
    ],
  }
}

/** A `singleBlock` field is pinned to one node type, so headings are reachable only when that type IS heading. */
function headingLevelsFor(
  features: RichTextConstraint['features'],
  singleBlock: RichTextFieldMeta['singleBlock'],
): readonly number[] | undefined {
  if (singleBlock) {
    return singleBlock.tag === 'heading' ? HEADING_LEVELS : undefined
  }
  const resolved = resolveEnabledFeatures(
    features === 'auto' ? undefined : features,
  )
  return resolved.heading ? HEADING_LEVELS : undefined
}

export function linksEnabled(features: RichTextSchemaConstraint['features']) {
  return resolveEnabledFeatures(features === 'auto' ? undefined : features).link
}

function linkKindsFor(
  features: RichTextSchemaConstraint['features'],
  kinds: RichTextSchemaConstraint['assetKinds'],
): readonly LinkKind[] | undefined {
  if (!linksEnabled(features)) return undefined
  return linkKindsForAssets(Boolean(kinds))
}

function richTextMetaOf(schema: z.ZodType): RichTextFieldMeta | undefined {
  const meta: CMSFieldMeta | undefined = getFieldMeta(schema)
  return meta?.widget === 'richtext' ? meta : undefined
}

function assetKinds(
  meta: RichTextFieldMeta,
): RichTextConstraint['assetKinds'] | undefined {
  if (!meta.assets) return undefined
  return meta.assets.accept?.length ? meta.assets.accept : 'any'
}

function assetConstraints(meta: RichTextFieldMeta) {
  const kinds = assetKinds(meta)
  return {
    ...(kinds ? { assetKinds: kinds } : {}),
    ...(meta.assets?.imageEdit === false ? { imageEdit: false as const } : {}),
    ...overridableConstraint(meta.assets?.overrides),
  }
}

function tablesConstraint({
  tables,
  singleBlock,
}: RichTextFieldMeta): TablesConstraint | undefined {
  if (!tables || singleBlock) return undefined
  return {
    colors: cellColors(tables).map(({ label, value }) => ({ label, value })),
  }
}

function constraintFor(visit: FieldPathVisit): RichTextConstraint | null {
  const meta = richTextMetaOf(visit.schema)
  if (!meta) return null
  const kinds = assetKinds(meta)
  const features = meta.features ?? 'auto'
  const levels = headingLevelsFor(features, meta.singleBlock)
  const links = linkKindsFor(features, kinds)
  const tables = tablesConstraint(meta)
  return {
    path: visit.path.join('.'),
    features,
    ...(meta.singleBlock ? { singleBlock: meta.singleBlock } : {}),
    ...assetConstraints(meta),
    ...(tables ? { tables } : {}),
    ...(levels ? { headingLevels: levels } : {}),
    ...(links ? { linkKinds: links } : {}),
    ...unionScopeOf(visit),
    example: exampleDoc(
      meta.singleBlock,
      { assets: kinds !== undefined, tables },
      links,
    ),
  }
}

/**
 * Neither `features` nor `singleBlock` is expressible in JSON Schema or enforced
 * by the storage layer, so without this an agent authors blind.
 */
export function collectRichTextConstraints(
  schema: z.ZodType,
): RichTextConstraint[] {
  return collectFieldPaths(schema, constraintFor)
}
