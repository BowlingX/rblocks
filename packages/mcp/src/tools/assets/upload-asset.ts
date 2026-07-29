import { GraphQLRequestError } from '@rblocks/core/cms'
import { nextOrderIndex } from '@rblocks/core/cms/tree-order'
import { ErrorCode } from '@rblocks/core/errors'
import { z } from 'zod'

import type { GraphQLClient } from '../../graphql/client.js'
import type { ToolServer } from '../guard.js'
import type { ProgressReporter } from './upload-lifecycle.js'

import { jsonResult } from '../result.js'
import { ToolError } from '../tool-error.js'
import { TREES } from '../trees/descriptors.js'
import { fetchSource } from './fetch-source.js'
import {
  AbortAssetUploadMutation,
  CreateAssetUploadMutation,
} from './operations.js'
import { AssetStateResultSchema } from './result-schemas.js'
import {
  assertAcceptedMime,
  finalize,
  limitForContentType,
  progressReporter,
  putBytes,
  signedHeaders,
  slugFromFilename,
  uploadLimits,
  waitForReady,
  widestLimit,
  withSlugSuffix,
} from './upload-lifecycle.js'

/** What this process will buffer; the presign mode has no such ceiling. */
const MAX_PROXIED_BYTES = 100 * 1024 * 1024
const SLUG_ATTEMPTS = 3

const DESCRIPTION = [
  'Add a file to the media library, either way round.',
  'Give a `sourceUrl` and this server fetches the bytes and stores them, then',
  'reports the asset once it is ready to reference.',
  'Give `contentType` and `sizeBytes` with no `sourceUrl` and it returns a',
  'presigned upload instead: PUT the bytes to `url` with exactly the `headers`',
  'reported — they are signed — and then call finish_asset_upload. Use this when',
  'you hold the file yourself, and for anything above 100 MB.',
  'An asset can only be referenced once its state is `ready`; processing',
  'extracts dimensions and a placeholder and may still be running when this',
  'returns, in which case call finish_asset_upload again to wait further.',
].join(' ')

const InputSchema = z.object({
  sourceUrl: z
    .string()
    .optional()
    .describe('Public http(s) URL to fetch the file from.'),
  filename: z
    .string()
    .optional()
    .describe('Original filename. Derived from `sourceUrl` when omitted.'),
  contentType: z
    .string()
    .optional()
    .describe('Media type. Required without `sourceUrl`.'),
  sizeBytes: z
    .number()
    .int()
    .positive()
    .optional()
    .describe('Exact byte length. Required without `sourceUrl`.'),
  folder: z
    .string()
    .optional()
    .describe('Asset folder row id, as `nodeRowId` from find_assets.'),
  name: z.string().optional().describe('Display name for the library entry.'),
})

type UploadInput = z.infer<typeof InputSchema>

const OutputSchema = z.union([
  AssetStateResultSchema.extend({ slug: z.string() }),
  z
    .object({
      assetId: z.string(),
      slug: z.string(),
      method: z.string(),
      url: z.string(),
      headers: z
        .record(z.string(), z.string())
        .describe('Send these verbatim; they are signed.'),
      expiresAt: z.string(),
      next: z.string(),
    })
    .describe('The presigned mode, when no `sourceUrl` was given.'),
])

function isSlugConflict(error: unknown) {
  return (
    error instanceof GraphQLRequestError &&
    error.errors.some((entry) => entry.code === ErrorCode.SlugConflict)
  )
}

interface CreatedUpload {
  assetId: string
  method: string
  url: string
  headers: Record<string, string>
  expiresAt: string
  slug: string
}

interface UploadDetails {
  filename: string
  contentType: string
  sizeBytes: number
  parentId: string | null
  orderIndex: string
  name: string | null
}

async function claimSlug(
  gql: GraphQLClient,
  details: UploadDetails,
  base: string,
  attempt: number,
): Promise<CreatedUpload> {
  const slug = withSlugSuffix(base, attempt)
  try {
    const data = await gql(CreateAssetUploadMutation, {
      parentId: details.parentId,
      slug,
      name: details.name,
      filename: details.filename,
      contentType: details.contentType,
      sizeBytes: String(details.sizeBytes),
      orderIndex: details.orderIndex,
    })
    const created = data.createAssetUpload
    const assetId = created?.asset?.rowId
    if (!created || !assetId) {
      throw new ToolError('The upload was not registered; nothing changed.')
    }
    return {
      assetId,
      method: created.method,
      url: created.url,
      headers: signedHeaders(created.headers),
      expiresAt: created.expiresAt,
      slug,
    }
  } catch (error) {
    if (!isSlugConflict(error) || attempt >= SLUG_ATTEMPTS - 1) throw error
    return await claimSlug(gql, details, base, attempt + 1)
  }
}

async function createUpload(
  gql: GraphQLClient,
  input: UploadInput,
  details: { filename: string; contentType: string; sizeBytes: number },
): Promise<CreatedUpload> {
  const parentId = input.folder ?? null
  return await claimSlug(
    gql,
    {
      ...details,
      parentId,
      orderIndex: nextOrderIndex(await TREES.asset.childOrders(gql, parentId)),
      name: input.name ?? null,
    },
    slugFromFilename(details.filename),
    0,
  )
}

async function uploadFromSource(
  gql: GraphQLClient,
  input: UploadInput,
  sourceUrl: string,
  report: ProgressReporter,
  allowedHosts: readonly string[] | undefined,
) {
  const limits = await uploadLimits(gql)
  // Bound the transfer by the workspace's own limit, so an oversized source is
  // refused mid-stream rather than buffered whole and then rejected.
  const cap = Math.min(
    input.contentType
      ? limitForContentType(limits, input.contentType)
      : widestLimit(limits),
    MAX_PROXIED_BYTES,
  )

  report('fetching the source')
  const fetched = await fetchSource(sourceUrl, {
    maxBytes: cap,
    refineCap: (served) =>
      Math.min(limitForContentType(limits, served), MAX_PROXIED_BYTES),
    ...(allowedHosts ? { allowedHosts } : {}),
  })
  const contentType = input.contentType ?? fetched.contentType
  if (!contentType) {
    throw new ToolError(
      'The source did not report a media type; pass `contentType`.',
    )
  }
  assertAcceptedMime(limits, contentType)

  const filename = input.filename ?? fetched.filename ?? 'upload'
  const created = await createUpload(gql, input, {
    filename,
    contentType,
    sizeBytes: fetched.bytes.length,
  })

  try {
    report('uploading to storage')
    await putBytes(created, fetched.bytes)
    report('finalizing')
    await finalize(gql, created.assetId)
  } catch (error) {
    // A pending upload holds one of the caller's slots until it is reaped.
    await gql(AbortAssetUploadMutation, { assetId: created.assetId }).catch(
      () => {},
    )
    throw error
  }

  const state = await waitForReady(gql, created.assetId, report)
  return jsonResult({
    ...state,
    slug: created.slug,
    ...(state.ready
      ? {}
      : {
          hint: 'Still processing. Call finish_asset_upload with this assetId to wait further.',
        }),
  })
}

async function createPresignedUpload(gql: GraphQLClient, input: UploadInput) {
  if (!input.contentType || !input.sizeBytes) {
    throw new ToolError(
      'Without `sourceUrl` this needs `contentType` and the exact `sizeBytes`; storage re-checks the length after the upload.',
    )
  }
  const limits = await uploadLimits(gql)
  assertAcceptedMime(limits, input.contentType)

  const created = await createUpload(gql, input, {
    filename: input.filename ?? 'upload',
    contentType: input.contentType,
    sizeBytes: input.sizeBytes,
  })
  return jsonResult({
    assetId: created.assetId,
    slug: created.slug,
    method: created.method,
    url: created.url,
    headers: created.headers,
    expiresAt: created.expiresAt,
    next: 'PUT the bytes to `url` with exactly these headers, then call finish_asset_upload.',
  })
}

export interface UploadAssetDeps {
  gql: GraphQLClient
  /** Hostnames this deployment fetches uploads from; empty means any public host. */
  allowedHosts?: readonly string[]
}

export function registerUploadAssetTool(
  server: ToolServer,
  deps: UploadAssetDeps,
) {
  server.registerTool(
    'upload_asset',
    {
      title: 'Upload asset',
      description: DESCRIPTION,
      inputSchema: InputSchema,
      outputSchema: OutputSchema,
      annotations: { readOnlyHint: false, openWorldHint: true },
    },
    async (input, ctx) => {
      const report = progressReporter(ctx)
      return input.sourceUrl
        ? await uploadFromSource(
            deps.gql,
            input,
            input.sourceUrl,
            report,
            deps.allowedHosts,
          )
        : await createPresignedUpload(deps.gql, input)
    },
  )
}
