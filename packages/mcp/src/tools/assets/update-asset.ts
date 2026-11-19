import { hasErrorCode } from '@rblocks/core/cms'
import { anchorSchema } from '@rblocks/core/cms/assets'
import { ErrorCode } from '@rblocks/core/errors'
import { pick } from 'es-toolkit'
import * as z from 'zod'

import type { GraphQLClient } from '#graphql/client.js'
import type { McpAssetMetadataSchema } from '#registry/asset-metadata.js'
import type { ToolServer } from '#tools/guard.js'

import { addedIssueProblems } from '#edit/new-issues.js'
import { patchProblems } from '#edit/undeclared-keys.js'
import {
  AssetEntryQuery,
  AssetMetadataQuery,
  UpdateAssetMetadataMutation,
} from '#graphql/operations.js'
import { jsonResult, ToolError } from '#tools/result.js'
import { RenameAssetNodeMutation } from '#tools/trees/operations.js'

const DESCRIPTION = [
  'Update alt text, caption, watermark, tags and the custom metadata fields',
  'this project defines on an asset. Only the fields named change. `replaceTags` overwrites the',
  'whole list (empty clears it); custom metadata merges key by key and a null',
  'removes a key, and a key this project does not define is refused. The',
  'library display name belongs to the tree entry: set it',
  "through `name`, which find_assets reports as the entry's `name`.",
].join(' ')

const InputSchema = z.strictObject({
  assetId: z
    .string()
    .describe('Asset id, as `assetId` from find_assets, not `nodeRowId`.'),
  nodeRowId: z
    .string()
    .optional()
    .describe('Library entry id, required only when renaming.'),
  name: z
    .string()
    .optional()
    .describe('Display name for the library entry. Needs `nodeRowId`.'),
  altText: z
    .string()
    .nullable()
    .optional()
    .describe(
      'Alt text used everywhere the asset appears; null clears it. Set `alt` on a prop to word one placement differently.',
    ),
  caption: z
    .string()
    .nullable()
    .optional()
    .describe(
      'Caption shown wherever a placement displays one; null clears it. Set `caption` on a prop to word one placement differently.',
    ),
  watermark: z
    .boolean()
    .optional()
    .describe(
      'Whether delivered renditions of this image carry the watermark unless a placement sets its own `watermark`; the public download always follows it.',
    ),
  watermarkPosition: anchorSchema
    .nullable()
    .optional()
    .describe(
      'Where the watermark sits; null uses the default position, as does a position the server does not allow.',
    ),
  addTags: z
    .array(z.string())
    .optional()
    .describe('Tags to add to the existing ones.'),
  removeTags: z
    .array(z.string())
    .optional()
    .describe('Tags to drop from the existing ones.'),
  replaceTags: z
    .array(z.string())
    .optional()
    .describe(
      'Replaces the whole tag list. Cannot be combined with add/remove.',
    ),
  customMetadata: z
    .record(z.string(), z.unknown())
    .optional()
    .describe(
      'Custom fields to merge in, per describe_asset_metadata; a null removes the key.',
    ),
})

export type UpdateAssetInput = z.infer<typeof InputSchema>

const OutputSchema = z.object({
  assetId: z.string(),
  name: z.string().optional().describe('Only when the entry was renamed.'),
  altText: z.string().nullish(),
  caption: z.string().nullish(),
  watermark: z.boolean(),
  watermarkPosition: anchorSchema.nullish(),
  tags: z.array(z.string().nullable()),
  customMetadata: z.unknown(),
})

function assertTagOptions(input: UpdateAssetInput) {
  if (input.replaceTags && (input.addTags || input.removeTags)) {
    throw new ToolError(
      '`replaceTags` already sets the whole list; drop `addTags` and `removeTags`.',
    )
  }
}

function mergeTags(
  current: readonly (string | null)[],
  input: UpdateAssetInput,
) {
  if (input.replaceTags) return [...new Set(input.replaceTags)]
  const removed = new Set(input.removeTags ?? [])
  const kept = current.filter(
    (tag): tag is string => typeof tag === 'string' && !removed.has(tag),
  )
  return [...new Set(kept).union(new Set(input.addTags ?? []))]
}

function mergeCustomMetadata(
  current: unknown,
  patch?: Record<string, unknown>,
) {
  const base =
    typeof current === 'object' && current !== null && !Array.isArray(current)
      ? { ...(current as Record<string, unknown>) }
      : {}
  if (!patch) return base
  for (const [key, value] of Object.entries(patch)) {
    if (value === null) delete base[key]
    else base[key] = value
  }
  return base
}

async function readCurrent(gql: GraphQLClient, assetId: string) {
  const read = await gql(AssetMetadataQuery, { assetId })
  const current = read.assets?.nodes?.[0]
  if (!current) {
    throw new ToolError(
      `No asset "${assetId}". find_assets reports it as \`assetId\`.`,
    )
  }
  return current
}

type CurrentAsset = Awaited<ReturnType<typeof readCurrent>>

function named<T>(value: T | undefined, stored: T) {
  return value === undefined ? stored : value
}

/** Every column is rewritten, so an unnamed field carries its current value. */
function metadataWrite(current: CurrentAsset, input: UpdateAssetInput) {
  return {
    assetId: input.assetId,
    altText: named(input.altText, current.altText ?? null),
    caption: named(input.caption, current.caption ?? null),
    watermark: named(input.watermark, current.watermark),
    watermarkPosition: named(
      input.watermarkPosition,
      current.watermarkPosition ?? null,
    ),
    tags: mergeTags(current.tags, input),
    customMetadata: mergeCustomMetadata(
      current.customMetadata,
      input.customMetadata,
    ),
    revision: current.revision,
  }
}

const schemaMismatch = (messages: string[]) =>
  new ToolError(
    `Custom metadata does not match this project's schema.\n${messages.join('\n')}`,
  )

/** The patch is applied to what was read; a concurrent write in between re-reads and applies it once more. */
async function writeMetadata(
  gql: GraphQLClient,
  input: UpdateAssetInput,
  schema: McpAssetMetadataSchema | undefined,
  read: CurrentAsset,
) {
  const attempt = async (current: CurrentAsset) => {
    const write = metadataWrite(current, input)
    if (schema && input.customMetadata) {
      const problems = addedIssueProblems(
        schema,
        write.customMetadata,
        () => mergeCustomMetadata(current.customMetadata),
        'The custom metadata',
      )
      if (problems.length > 0) throw schemaMismatch(problems)
    }
    const data = await gql(UpdateAssetMetadataMutation, write)
    return data.updateAssetMetadata?.result ?? write
  }
  try {
    return await attempt(read)
  } catch (error) {
    if (!hasErrorCode(error, ErrorCode.AssetConflict)) throw error
    return attempt(await readCurrent(gql, input.assetId))
  }
}

const WRITTEN_KEYS = [
  'altText',
  'caption',
  'watermark',
  'watermarkPosition',
  'tags',
  'customMetadata',
] as const

const ENTRY_KEYS = new Set(['assetId', 'nodeRowId', 'name'])

const writesMetadata = (input: UpdateAssetInput) =>
  Object.entries(input).some(
    ([key, value]) => value !== undefined && !ENTRY_KEYS.has(key),
  )

/** Key by key against the project schema; accepted values come back parsed, and a null still deletes. */
function parsedCustomMetadata(
  schema: McpAssetMetadataSchema | undefined,
  patch: Record<string, unknown> | undefined,
) {
  if (!schema || !patch) return patch
  const shape = schema.shape as Record<string, z.ZodType>
  const written = Object.fromEntries(
    Object.entries(patch).filter(([, value]) => value !== null),
  )
  const { messages, parsed } = patchProblems(
    written,
    (key) => shape[key],
    (path) =>
      `"${path}" is not a field this project defines. Call describe_asset_metadata for the schema.`,
  )
  if (messages.length > 0) throw schemaMismatch(messages)
  return { ...patch, ...parsed }
}

/** Checked before anything is written, so a rename never reaches another asset's entry or a folder. */
async function assertEntryOf(
  gql: GraphQLClient,
  { nodeId }: { nodeId: string },
  assetId: string,
) {
  const read = await gql(AssetEntryQuery, { nodeId })
  const entry = read.assetTrees?.nodes?.[0]
  const owner = entry?.__typename === 'AssetNode' ? entry.assetId : null
  if (owner?.toLowerCase() !== assetId.toLowerCase()) {
    throw new ToolError(
      `"${nodeId}" is not a library entry of asset "${assetId}". find_assets reports both on one row.`,
    )
  }
}

function renameOf({ nodeRowId, name }: UpdateAssetInput) {
  if (name === undefined) return null
  if (!nodeRowId) {
    throw new ToolError(
      'Renaming needs `nodeRowId`, the library entry find_assets reports alongside `assetId`.',
    )
  }
  return { nodeId: nodeRowId, name }
}

async function runUpdate(
  gql: GraphQLClient,
  input: UpdateAssetInput,
  metadataSchema?: McpAssetMetadataSchema,
) {
  assertTagOptions(input)
  const customMetadata = parsedCustomMetadata(
    metadataSchema,
    input.customMetadata,
  )
  const rename = renameOf(input)
  const [, current] = await Promise.all([
    rename && assertEntryOf(gql, rename, input.assetId),
    readCurrent(gql, input.assetId),
  ])
  const result = writesMetadata(input)
    ? await writeMetadata(
        gql,
        { ...input, customMetadata },
        metadataSchema,
        current,
      )
    : current
  if (rename) await gql(RenameAssetNodeMutation, rename)

  return jsonResult({
    assetId: input.assetId,
    ...(rename && { name: rename.name }),
    ...pick(result, WRITTEN_KEYS),
  })
}

export function registerUpdateAssetTool(
  server: ToolServer,
  gql: GraphQLClient,
  metadataSchema?: McpAssetMetadataSchema,
) {
  server.registerTool(
    'update_asset',
    {
      title: 'Update asset',
      description: DESCRIPTION,
      inputSchema: InputSchema,
      outputSchema: OutputSchema,
      annotations: { readOnlyHint: false, openWorldHint: false },
    },
    (input) => runUpdate(gql, input, metadataSchema),
  )
}
