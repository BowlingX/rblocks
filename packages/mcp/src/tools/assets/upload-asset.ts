import type { ResultOf } from '@graphql-typed-document-node/core'

import { hasErrorCode } from '@rblocks/core/cms'
import {
  assetExtensionForMime,
  resolveAssetMime,
  splitExtension,
} from '@rblocks/core/cms/assets'
import { ErrorCode } from '@rblocks/core/errors'
import * as z from 'zod'

import type { GraphQLClient } from '#graphql/client.js'
import type { ToolServer } from '#tools/guard.js'

import { jsonResult, ToolError } from '#tools/result.js'

import type { ProgressReporter } from './upload-lifecycle.js'

import { fetchSource } from './fetch-source.js'
import {
  CreateAssetReplacementUploadMutation,
  CreateAssetUploadMutation,
} from './operations.js'
import { AssetStateResultSchema } from './result-schemas.js'
import {
  assertAcceptedMime,
  limitForContentType,
  progressReporter,
  signedHeaders,
  slugFromFilename,
  uploadLimits,
  waitForReady,
  withSlugSuffix,
  storeUpload,
} from './upload-lifecycle.js'

/** What this process will buffer; the presign mode has no such ceiling. */
const MAX_PROXIED_BYTES = 100 * 1024 * 1024
const MAX_PARALLEL_SOURCE_UPLOADS = 4
const SLUG_ATTEMPTS = 3

const DESCRIPTION = [
  'Add a file to the media library. With `sourceUrl` this server fetches and',
  'stores the bytes and reports the asset once it is ready. With `contentType`',
  'and `sizeBytes` instead it returns a presigned upload: PUT the bytes to',
  '`url` with exactly the signed `headers`, then call finish_asset_upload; use',
  'this for files you hold yourself and for anything above 100 MB.',
  'An asset is referenceable once its state is `ready`; if processing is still',
  'running when this returns, finish_asset_upload waits for it.',
  'With `replace` the file becomes the new file of that asset, which keeps its',
  'id, usages and metadata.',
].join(' ')

const InputSchema = z.strictObject({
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
  replace: z
    .string()
    .optional()
    .describe(
      'Asset id whose file this upload replaces; the new file must be of the same kind (image, video or other). Not with `folder` or `name`.',
    ),
})

type UploadInput = z.infer<typeof InputSchema>

const SLUG = z
  .string()
  .optional()
  .describe('Slug of the new library entry; absent for a replacement.')

const OutputSchema = z.union([
  AssetStateResultSchema.extend({ slug: SLUG }),
  z
    .object({
      assetId: z.string(),
      slug: SLUG,
      replaces: z.string().optional(),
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

interface CreatedUpload {
  assetId: string
  method: string
  url: string
  headers: Record<string, string>
  expiresAt: string
  slug?: string
}

type UploadPayload = ResultOf<
  typeof CreateAssetUploadMutation
>['createAssetUpload']

function registeredUpload(created: UploadPayload): CreatedUpload {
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
  }
}

interface UploadDetails {
  filename: string
  contentType: string
  sizeBytes: number
  parentId: string | null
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
    })
    return { ...registeredUpload(data.createAssetUpload), slug }
  } catch (error) {
    if (
      !hasErrorCode(error, ErrorCode.SlugConflict) ||
      attempt >= SLUG_ATTEMPTS - 1
    ) {
      throw error
    }
    return await claimSlug(gql, details, base, attempt + 1)
  }
}

async function createUpload(
  gql: GraphQLClient,
  input: UploadInput,
  details: { filename: string; contentType: string; sizeBytes: number },
): Promise<CreatedUpload> {
  if (input.replace) {
    const data = await gql(CreateAssetReplacementUploadMutation, {
      assetId: input.replace,
      filename: details.filename,
      contentType: details.contentType,
      sizeBytes: String(details.sizeBytes),
    })
    return registeredUpload(data.createAssetReplacementUpload)
  }
  const parentId = input.folder ?? null
  return await claimSlug(
    gql,
    {
      ...details,
      parentId,
      name: input.name ?? null,
    },
    slugFromFilename(details.filename),
    0,
  )
}

/** `name`, or "upload", with the extension of `contentType` when it has none. */
function storedFilename(name: string | null | undefined, contentType: string) {
  const base = name || 'upload'
  const extension = assetExtensionForMime(contentType)
  return extension && !splitExtension(base)[1] ? `${base}.${extension}` : base
}

let sourceUploads = 0

/** The fetched file stays in memory until it is stored, so the server buffers only a few at once. */
async function withSourceSlot<T>(run: () => Promise<T>) {
  if (sourceUploads >= MAX_PARALLEL_SOURCE_UPLOADS) {
    throw new ToolError(
      'Too many uploads from a URL are running on this server; retry shortly, or upload in presigned mode (contentType and sizeBytes, no sourceUrl).',
    )
  }
  sourceUploads += 1
  try {
    return await run()
  } finally {
    sourceUploads -= 1
  }
}

async function fetchAndStore(
  gql: GraphQLClient,
  input: UploadInput,
  sourceUrl: string,
  report: ProgressReporter,
  allowedHosts: readonly string[] | undefined,
) {
  const limits = await uploadLimits(gql)
  // Capped by the workspace limit so an oversized source is refused mid-stream, not buffered whole.
  const cap = Math.min(
    limitForContentType(limits, input.contentType),
    MAX_PROXIED_BYTES,
  )

  report('fetching the source')
  const fetched = await fetchSource(sourceUrl, {
    maxBytes: cap,
    refineCap: (served) =>
      Math.min(limitForContentType(limits, served), MAX_PROXIED_BYTES),
    ...(allowedHosts ? { allowedHosts } : {}),
  })
  const named = input.filename ?? fetched.filename
  const contentType =
    input.contentType ??
    resolveAssetMime(fetched.contentType ?? '', named ?? '')
  if (!contentType) {
    throw new ToolError(
      'The source did not report a media type; pass `contentType`.',
    )
  }
  assertAcceptedMime(limits, contentType)

  const created = await createUpload(gql, input, {
    filename: storedFilename(named, contentType),
    contentType,
    sizeBytes: fetched.bytes.length,
  })

  await storeUpload(gql, created, fetched.bytes, report)
  return created
}

async function uploadFromSource(
  gql: GraphQLClient,
  input: UploadInput,
  sourceUrl: string,
  report: ProgressReporter,
  allowedHosts: readonly string[] | undefined,
) {
  const created = await withSourceSlot(() =>
    fetchAndStore(gql, input, sourceUrl, report, allowedHosts),
  )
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
    filename: storedFilename(input.filename, input.contentType),
    contentType: input.contentType,
    sizeBytes: input.sizeBytes,
  })
  return jsonResult({
    assetId: created.assetId,
    slug: created.slug,
    replaces: input.replace,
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
      if (input.replace && (input.folder || input.name)) {
        throw new ToolError(
          'A replacement keeps the library entry of its asset; drop `folder` and `name`.',
        )
      }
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
