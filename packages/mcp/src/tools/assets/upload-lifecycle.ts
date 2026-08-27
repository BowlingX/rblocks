import type { ServerContext } from '@modelcontextprotocol/server'

import { assetCategoryForMime } from '@rblocks/core/cms/assets'
import { z } from 'zod'

import type { GraphQLClient } from '#graphql/client.js'

import { ToolError } from '#tools/tool-error.js'

import {
  AbortAssetUploadMutation,
  AssetStateQuery,
  AssetUploadConfigQuery,
  FinalizeAssetUploadMutation,
} from './operations.js'
import { AssetStateSchema } from './result-schemas.js'

const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9._~-]*[a-z0-9])?$/u

export type ProgressReporter = (message: string) => void

/** The spec forbids unrequested progress; delivery is advisory (`json` mode drops mid-call notifications). */
export function progressReporter(ctx: ServerContext): ProgressReporter {
  const progressToken = ctx.mcpReq._meta?.progressToken
  if (progressToken === undefined) return () => {}

  let progress = 0
  return (message) => {
    progress += 1
    void ctx.mcpReq
      .notify({
        method: 'notifications/progress',
        params: { progressToken, progress, message },
      })
      .catch(() => {})
  }
}

export type AssetState = z.infer<typeof AssetStateSchema>

export function slugFromFilename(filename: string): string {
  const cleaned = filename
    .toLowerCase()
    .replaceAll(/[^a-z0-9._~-]+/gu, '-')
    .replaceAll(/-{2,}/gu, '-')
    .replace(/^[^a-z0-9]+/u, '')
    .replace(/[^a-z0-9]+$/u, '')
  return SLUG_PATTERN.test(cleaned) ? cleaned : `file-${Date.now()}`
}

export function withSlugSuffix(slug: string, attempt: number): string {
  if (attempt === 0) return slug
  const dot = slug.lastIndexOf('.')
  const suffix = Math.random().toString(36).slice(2, 8)
  if (dot <= 0) return `${slug}-${suffix}`
  return `${slug.slice(0, dot)}-${suffix}${slug.slice(dot)}`
}

export async function uploadLimits(gql: GraphQLClient) {
  const data = await gql(AssetUploadConfigQuery, {})
  return data.assetUploadConfig
}

export function limitForContentType(
  limits: Awaited<ReturnType<typeof uploadLimits>>,
  contentType: string,
): number {
  if (contentType === 'image/svg+xml') return Number(limits.maxBytesSvg)
  const category = assetCategoryForMime(contentType)
  if (category === 'image') return Number(limits.maxBytesImage)
  if (category === 'video') return Number(limits.maxBytesVideo)
  return Number(limits.maxBytesOther)
}

export function widestLimit(
  limits: Awaited<ReturnType<typeof uploadLimits>>,
): number {
  return Math.max(
    Number(limits.maxBytesImage),
    Number(limits.maxBytesVideo),
    Number(limits.maxBytesOther),
    Number(limits.maxBytesSvg),
  )
}

export function assertAcceptedMime(
  limits: Awaited<ReturnType<typeof uploadLimits>>,
  contentType: string,
) {
  if (limits.acceptedMimeTypes.includes(contentType)) return
  throw new ToolError(
    `"${contentType}" is not an accepted media type. This project accepts: ${limits.acceptedMimeTypes.join(', ')}.`,
  )
}

/** The presigned headers arrive as a JSON scalar, which codegen types as opaque. */
export function signedHeaders(value: unknown): Record<string, string> {
  if (typeof value !== 'object' || value === null) return {}
  return Object.fromEntries(
    Object.entries(value).flatMap(([key, entry]) =>
      typeof entry === 'string' ? [[key, entry] as const] : [],
    ),
  )
}

/** `content-type` is signed, so the headers go back verbatim (SVG is presigned as octet-stream). */
async function putBytes(
  target: { method: string; url: string; headers: Record<string, string> },
  bytes: Buffer,
) {
  const response = await fetch(target.url, {
    method: target.method,
    headers: target.headers,
    body: new Uint8Array(bytes),
  })
  if (!response.ok) {
    throw new ToolError(
      `Storage refused the upload with HTTP ${response.status}.`,
    )
  }
}

export async function readAssetState(
  gql: GraphQLClient,
  assetId: string,
): Promise<AssetState> {
  const data = await gql(AssetStateQuery, { assetId })
  const row = data.assets?.nodes?.[0]
  if (!row) throw new ToolError(`No asset "${assetId}".`)
  const image = 'thumbhash' in row ? row : null
  const sized = 'width' in row ? row : null
  return {
    assetId: row.rowId,
    state: row.state,
    ready: row.state === 'ready',
    errorReason: row.errorReason,
    contentType: row.contentType,
    sizeBytes: row.sizeBytes,
    ...(sized ? { width: sized.width, height: sized.height } : {}),
    ...(image ? { thumbhash: image.thumbhash, sha256: image.sha256 } : {}),
  }
}

const POLL_DELAYS_MS = [250, 500, 1000, 1500, 2000, 3000, 3000, 3000]

/** Bounded: processing is a worker job that can outlast any sensible wait. */
export async function waitForReady(
  gql: GraphQLClient,
  assetId: string,
  onProgress?: ProgressReporter,
  attempt = 0,
): Promise<AssetState> {
  const current = await readAssetState(gql, assetId)
  const delay = POLL_DELAYS_MS[attempt]
  if (current.ready || current.state === 'failed' || delay === undefined) {
    return current
  }
  onProgress?.(`processing (${current.state})`)
  await new Promise((resolve) => setTimeout(resolve, delay))
  return await waitForReady(gql, assetId, onProgress, attempt + 1)
}

export async function finalize(gql: GraphQLClient, assetId: string) {
  await gql(FinalizeAssetUploadMutation, { assetId })
}

export async function storeUpload(
  gql: GraphQLClient,
  created: {
    assetId: string
    method: string
    url: string
    headers: Record<string, string>
  },
  bytes: Buffer,
  report: ProgressReporter,
) {
  try {
    report('uploading to storage')
    await putBytes(created, bytes)
    report('finalizing')
    await finalize(gql, created.assetId)
  } catch (error) {
    // A pending upload holds one of the caller's slots until it is reaped.
    await gql(AbortAssetUploadMutation, { assetId: created.assetId }).catch(
      () => {},
    )
    throw error
  }
}
