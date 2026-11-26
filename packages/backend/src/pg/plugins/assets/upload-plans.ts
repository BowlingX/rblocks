import type { PgClient, PgExecutor } from 'postgraphile/@dataplan/pg'

import {
  loadOneWithPgClient,
  sideEffectWithPgClient,
} from 'postgraphile/@dataplan/pg'
import { constant, sideEffect, type Step } from 'postgraphile/grafast'

import type {
  CreateAssetReplacementUploadInput,
  CreateAssetUploadInput,
  MutationAbortAssetUploadArgs,
  MutationCompleteAssetMultipartUploadArgs,
  MutationFinalizeAssetUploadArgs,
  MutationRetryAssetProcessingArgs,
  MutationSignAssetPartArgs,
  QueryAssetUploadPartsArgs,
} from '#gql-types.js'
import type { MultipartPart } from '#lib/storage/types.js'
import type { TypedFieldArgs } from '#pg/types.js'

import { config } from '#config.js'
import {
  ACCEPTED_ASSET_TYPES,
  getStorage,
  storageUploadContentType,
} from '#lib/storage/index.js'

import {
  beginAssetReplacement,
  beginAssetUpload,
  expireAssetUpload,
  failAssetUpload,
  getAssetUploadInfo,
  markAssetUploaded,
  replacedAssetId,
  retryAssetProcessing,
  setAssetMultipartId,
  type AssetRow,
  type AssetUploadInfo,
} from './sql.js'
import {
  assertParts,
  assertPartNumber,
  assertPendingMultipart,
  assertStorageConfigured,
  partsSizeError,
  tooLargeError,
  uploadStateError,
  validateReplacementInput,
  validateUploadInput,
} from './validation.js'

interface BegunUpload {
  row: AssetRow
  contentType: string
  sizeBytes: number
}

type Begin<TInput> = (client: PgClient, input: TInput) => Promise<BegunUpload>

function pendingLimits() {
  return {
    ttlSeconds: config.ASSET_PENDING_TTL_HOURS * 3600,
    maxPending: config.ASSET_MAX_PENDING_PER_USER,
  }
}

const beginUpload: Begin<CreateAssetUploadInput> = async (client, input) => {
  const params = { ...validateUploadInput(input), ...pendingLimits() }
  return { ...params, row: await beginAssetUpload(client, params) }
}

const beginReplacement: Begin<CreateAssetReplacementUploadInput> = async (
  client,
  input,
) => {
  const params = { ...validateReplacementInput(input), ...pendingLimits() }
  return { ...params, row: await beginAssetReplacement(client, params) }
}

function beginUploadPlan<TInput, T>(
  executor: PgExecutor,
  begin: Begin<TInput>,
  complete: (client: PgClient, upload: BegunUpload) => Promise<T>,
) {
  return (_$root: Step, fieldArgs: TypedFieldArgs<{ input: TInput }>) =>
    sideEffectWithPgClient(
      executor,
      fieldArgs.getRaw('input'),
      async (client, input) => {
        assertStorageConfigured()
        return complete(client, await begin(client, input))
      },
    )
}

interface MultipartIds {
  assetId: string
  uploadId: string
}

function pendingMultipartPlan<TExtra, TResult>(
  executor: PgExecutor,
  $steps: [Step<string>, Step<string>, Step<TExtra>],
  check: (extra: TExtra) => void,
  complete: (
    info: AssetUploadInfo,
    extra: TExtra,
    ids: MultipartIds,
    client: PgClient,
  ) => Promise<TResult>,
) {
  return sideEffectWithPgClient(
    executor,
    $steps,
    async (client, [assetId, uploadId, extra]) => {
      assertStorageConfigured()
      check(extra)
      const info = await getAssetUploadInfo(client, assetId)
      assertPendingMultipart(info, uploadId)
      return complete(info, extra, { assetId, uploadId }, client)
    },
  )
}

function uploadInfoPlan<T>(
  executor: PgExecutor,
  $assetId: Step<string>,
  complete: (
    client: PgClient,
    info: AssetUploadInfo | null,
    assetId: string,
  ) => Promise<T>,
) {
  return sideEffectWithPgClient(executor, $assetId, async (client, assetId) => {
    assertStorageConfigured()
    return complete(client, await getAssetUploadInfo(client, assetId), assetId)
  })
}

function assetUploadPartsPlan(executor: PgExecutor) {
  return (_$root: Step, fieldArgs: TypedFieldArgs<QueryAssetUploadPartsArgs>) =>
    loadOneWithPgClient(
      executor,
      [fieldArgs.getRaw('assetId'), fieldArgs.getRaw('uploadId')],
      (client, batch) =>
        Promise.all(
          batch.map(async ([assetId, uploadId]) => {
            assertStorageConfigured()
            const info = await getAssetUploadInfo(client, assetId)
            assertPendingMultipart(info, uploadId)
            return getStorage().listParts(info.storage_key, uploadId)
          }),
        ),
    )
}

export function uploadQueryPlans(executor: PgExecutor) {
  return {
    assetUploadConfig: () => constant({ acceptedTypes: ACCEPTED_ASSET_TYPES }),
    assetUploadParts: assetUploadPartsPlan(executor),
  }
}

async function presignSingleUpload(
  _client: PgClient,
  { row, contentType, sizeBytes }: BegunUpload,
) {
  const presigned = await getStorage().presignUpload(
    row.storage_key,
    storageUploadContentType(contentType),
    sizeBytes,
  )
  return {
    assetId: row.id,
    method: presigned.method,
    url: presigned.url,
    headers: presigned.headers,
    expiresAt: presigned.expiresAt.toISOString(),
  }
}

async function startMultipartUpload(
  client: PgClient,
  { row, contentType }: BegunUpload,
) {
  const { uploadId } = await getStorage().createMultipartUpload(
    row.storage_key,
    storageUploadContentType(contentType),
  )
  try {
    await setAssetMultipartId(client, row.id, uploadId)
  } catch (error) {
    await getStorage()
      .abortMultipartUpload(row.storage_key, uploadId)
      .catch(() => {})
    throw error
  }
  return { assetId: row.id, uploadId, key: row.id }
}

function signAssetPartPlan(executor: PgExecutor) {
  return (_$root: Step, fieldArgs: TypedFieldArgs<MutationSignAssetPartArgs>) =>
    pendingMultipartPlan(
      executor,
      [
        fieldArgs.getRaw('assetId'),
        fieldArgs.getRaw('uploadId'),
        fieldArgs.getRaw('partNumber'),
      ],
      assertPartNumber,
      async (info, partNumber, { uploadId }) => {
        const presigned = await getStorage().presignUploadPart(
          info.storage_key,
          uploadId,
          partNumber,
        )
        return {
          url: presigned.url,
          expiresAt: presigned.expiresAt.toISOString(),
        }
      },
    )
}

function completedBytes(
  stored: readonly MultipartPart[],
  partNumbers: ReadonlySet<number>,
) {
  return stored
    .filter((part) => partNumbers.has(part.partNumber))
    .reduce((sum, part) => sum + part.size, 0)
}

function completeAssetMultipartUploadPlan(executor: PgExecutor) {
  return (
    _$root: Step,
    fieldArgs: TypedFieldArgs<MutationCompleteAssetMultipartUploadArgs>,
  ) => {
    // Like finalize: a refusal is returned as data so the expiry commits before it is raised.
    const $result = pendingMultipartPlan(
      executor,
      [
        fieldArgs.getRaw('assetId'),
        fieldArgs.getRaw('uploadId'),
        fieldArgs.getRaw('parts'),
      ],
      assertParts,
      async (info, parts, { assetId, uploadId }, client) => {
        const storage = getStorage()
        const stored = await storage.listParts(info.storage_key, uploadId)
        const partNumbers = new Set(parts.map((part) => part.partNumber))
        if (completedBytes(stored, partNumbers) !== info.declared_size_bytes) {
          await expirePendingUpload(client, info, assetId)
          return { assetId, sizeMatches: false }
        }
        await storage.completeMultipartUpload(
          info.storage_key,
          uploadId,
          parts.map((part) => ({
            partNumber: part.partNumber,
            etag: part.etag,
          })),
        )
        return { assetId, sizeMatches: true }
      },
    )
    return sideEffect($result, ({ assetId, sizeMatches }) => {
      if (!sizeMatches) throw partsSizeError()
      return { assetId }
    })
  }
}

async function expirePendingUpload(
  client: PgClient,
  info: AssetUploadInfo,
  assetId: string,
) {
  if (info.multipart_upload_id) {
    await getStorage().abortMultipartUpload(
      info.storage_key,
      info.multipart_upload_id,
    )
  }
  return expireAssetUpload(client, assetId)
}

function abortAssetUploadPlan(executor: PgExecutor) {
  return (
    _$root: Step,
    fieldArgs: TypedFieldArgs<MutationAbortAssetUploadArgs>,
  ) =>
    uploadInfoPlan(
      executor,
      fieldArgs.getRaw('assetId'),
      async (client, info, assetId) => {
        if (!info || info.state !== 'pending') throw uploadStateError()
        const row = await expirePendingUpload(client, info, assetId)
        return { assetId: row?.id ?? null }
      },
    )
}

async function finalizeUpload(
  client: PgClient,
  info: AssetUploadInfo | null,
  assetId: string,
) {
  if (!info) {
    const replaced = await replacedAssetId(client, assetId)
    if (!replaced) throw uploadStateError()
    return { assetId: replaced, tooLargeAbove: null }
  }
  if (info.state !== 'pending') {
    const row = await markAssetUploaded(client, assetId, null, null)
    return { assetId: row.id, tooLargeAbove: null }
  }
  const stat = await getStorage().head(info.storage_key)
  const declaredBytes = info.declared_size_bytes ?? 0
  if (!stat || stat.size < declaredBytes) throw uploadStateError()
  if (stat.size > declaredBytes) {
    await failAssetUpload(client, assetId, 'too_large', true)
    return { assetId, tooLargeAbove: declaredBytes }
  }
  const row = await markAssetUploaded(client, assetId, stat.size, stat.etag)
  return { assetId: row.id, tooLargeAbove: null }
}

function finalizeAssetUploadPlan(executor: PgExecutor) {
  return (
    _$root: Step,
    fieldArgs: TypedFieldArgs<MutationFinalizeAssetUploadArgs>,
  ) => {
    // The callback runs inside one wrapped transaction: throwing from
    // it would roll back the fail-transition and its cleanup job, so
    // the too-large outcome is returned as data and raised only after
    // the transaction committed.
    const $result = uploadInfoPlan(
      executor,
      fieldArgs.getRaw('assetId'),
      finalizeUpload,
    )
    return sideEffect($result, (result) => {
      if (result.tooLargeAbove != null) {
        throw tooLargeError(result.tooLargeAbove)
      }
      return result
    })
  }
}

function retryAssetProcessingPlan(executor: PgExecutor) {
  return (
    _$root: Step,
    fieldArgs: TypedFieldArgs<MutationRetryAssetProcessingArgs>,
  ) =>
    sideEffectWithPgClient(
      executor,
      fieldArgs.getRaw('assetId'),
      async (client, assetId) => ({
        assetId: (await retryAssetProcessing(client, assetId)).id,
      }),
    )
}

export function uploadMutationPlans(executor: PgExecutor) {
  return {
    createAssetUpload: beginUploadPlan(
      executor,
      beginUpload,
      presignSingleUpload,
    ),
    createAssetMultipartUpload: beginUploadPlan(
      executor,
      beginUpload,
      startMultipartUpload,
    ),
    createAssetReplacementUpload: beginUploadPlan(
      executor,
      beginReplacement,
      presignSingleUpload,
    ),
    createAssetReplacementMultipartUpload: beginUploadPlan(
      executor,
      beginReplacement,
      startMultipartUpload,
    ),
    signAssetPart: signAssetPartPlan(executor),
    completeAssetMultipartUpload: completeAssetMultipartUploadPlan(executor),
    abortAssetUpload: abortAssetUploadPlan(executor),
    finalizeAssetUpload: finalizeAssetUploadPlan(executor),
    retryAssetProcessing: retryAssetProcessingPlan(executor),
  }
}
