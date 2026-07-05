import { ALLOWED_ASSET_MIME_TYPES } from '@rblocks/core/cms/assets'
import {
  loadOneWithPgClient,
  sideEffectWithPgClient,
  type PgClient,
} from 'postgraphile/@dataplan/pg'
import { access, constant, sideEffect, type Step } from 'postgraphile/grafast'
import { extendSchema, gql } from 'postgraphile/utils'

import type {
  CreateAssetUploadInput,
  MutationAbortAssetUploadArgs,
  MutationCompleteAssetMultipartUploadArgs,
  MutationCreateAssetUploadArgs,
  MutationFinalizeAssetUploadArgs,
  MutationRetryAssetProcessingArgs,
  MutationSignAssetPartArgs,
  QueryAssetUploadPartsArgs,
} from '#gql-types.js'

import { config } from '#config.js'
import {
  getStorage,
  maxBytesForMime,
  storageUploadContentType,
} from '#lib/storage/index.js'

import type { TypedFieldArgs } from '../../types.js'

import {
  beginAssetUpload,
  expireAssetUpload,
  failAssetUpload,
  getAssetUploadInfo,
  markAssetUploaded,
  retryAssetProcessing,
  setAssetMultipartId,
  type AssetRow,
} from './sql.js'
import {
  assertParts,
  assertPartNumber,
  assertPendingMultipart,
  assertStorageConfigured,
  tooLargeError,
  uploadStateError,
  validateUploadInput,
} from './validation.js'

function toBeginParams(rawInput: CreateAssetUploadInput) {
  const input = validateUploadInput(rawInput)
  return {
    ...input,
    ttlSeconds: config.ASSET_PENDING_TTL_HOURS * 3600,
    maxPending: config.ASSET_MAX_PENDING_PER_USER,
  }
}

export const AssetsPlugin = extendSchema((build) => {
  const assetResource = build.input.pgRegistry.pgResources['asset']
  if (!assetResource) throw new Error('pgResource missing for asset')
  const executor = assetResource.executor

  function assetFromResult($result: Step<{ assetId: string | null }>) {
    return assetResource!.get({ id: access($result, 'assetId') })
  }

  function beginUploadPlan<T>(
    fieldArgs: TypedFieldArgs<MutationCreateAssetUploadArgs>,
    complete: (
      client: PgClient,
      row: AssetRow,
      params: ReturnType<typeof toBeginParams>,
    ) => Promise<T>,
  ) {
    return sideEffectWithPgClient(
      executor,
      fieldArgs.getRaw('input'),
      async (client, input) => {
        assertStorageConfigured()
        const params = toBeginParams(input)
        const row = await beginAssetUpload(client, params)
        return complete(client, row, params)
      },
    )
  }

  return {
    typeDefs: gql`
      input CreateAssetUploadInput {
        """
        Parent folder; null places the asset at the tree root.
        """
        parentId: UUID
        slug: String!
        name: String
        filename: String!
        contentType: String!
        sizeBytes: BigInt!
        orderIndex: String
      }

      input AssetUploadPartInput {
        partNumber: Int!
        etag: String!
      }

      type AssetUploadConfig {
        acceptedMimeTypes: [String!]!
        maxBytesImage: BigInt!
        maxBytesVideo: BigInt!
        maxBytesOther: BigInt!
        maxBytesSvg: BigInt!
      }

      type AssetUploadPart {
        partNumber: Int!
        size: BigInt!
        etag: String!
      }

      type CreateAssetUploadPayload {
        asset: Asset
        method: String!
        url: String!
        headers: JSON!
        expiresAt: Datetime!
      }

      type CreateAssetMultipartUploadPayload {
        asset: Asset
        uploadId: String!
        """
        The upload key to echo in part and completion calls (the asset id).
        """
        key: String!
      }

      type SignAssetPartPayload {
        url: String!
        expiresAt: Datetime!
      }

      type CompleteAssetMultipartUploadPayload {
        asset: Asset
      }

      type AbortAssetUploadPayload {
        asset: Asset
      }

      type FinalizeAssetUploadPayload {
        asset: Asset
      }

      type RetryAssetProcessingPayload {
        asset: Asset
      }

      extend type Query {
        """
        Accepted MIME types and per-category size limits in bytes.
        """
        assetUploadConfig: AssetUploadConfig!

        """
        Parts uploaded so far for a resumable multipart upload.
        """
        assetUploadParts(assetId: UUID!, uploadId: String!): [AssetUploadPart!]!
      }

      extend type Mutation {
        """
        Registers a pending asset and presigns a single PUT upload. Confirm
        with \`finalizeAssetUpload\`.
        """
        createAssetUpload(
          input: CreateAssetUploadInput!
        ): CreateAssetUploadPayload

        """
        Registers a pending asset for a multipart upload. Sign parts with
        \`signAssetPart\`, then \`completeAssetMultipartUpload\` and
        \`finalizeAssetUpload\`.
        """
        createAssetMultipartUpload(
          input: CreateAssetUploadInput!
        ): CreateAssetMultipartUploadPayload

        """
        Presigns the upload of a single multipart part.
        """
        signAssetPart(
          assetId: UUID!
          uploadId: String!
          partNumber: Int!
        ): SignAssetPartPayload

        """
        Completes the multipart upload in storage; verification happens in
        \`finalizeAssetUpload\`.
        """
        completeAssetMultipartUpload(
          assetId: UUID!
          uploadId: String!
          parts: [AssetUploadPartInput!]!
        ): CompleteAssetMultipartUploadPayload

        """
        Cancels an in-flight upload and schedules cleanup of already
        transferred bytes.
        """
        abortAssetUpload(assetId: UUID!): AbortAssetUploadPayload

        """
        Verifies the uploaded bytes and moves the asset to \`uploaded\`,
        enqueueing processing. Idempotent.
        """
        finalizeAssetUpload(assetId: UUID!): FinalizeAssetUploadPayload

        """
        Re-enqueues processing for a \`failed\` asset whose bytes were already
        verified.
        """
        retryAssetProcessing(assetId: UUID!): RetryAssetProcessingPayload
      }
    `,
    objects: {
      Query: {
        plans: {
          assetUploadConfig() {
            return constant({
              acceptedMimeTypes: ALLOWED_ASSET_MIME_TYPES,
              maxBytesImage: config.ASSET_MAX_BYTES_IMAGE,
              maxBytesVideo: config.ASSET_MAX_BYTES_VIDEO,
              maxBytesOther: config.ASSET_MAX_BYTES_OTHER,
              maxBytesSvg: config.ASSET_MAX_BYTES_SVG,
            })
          },
          assetUploadParts(
            _$root: Step,
            fieldArgs: TypedFieldArgs<QueryAssetUploadPartsArgs>,
          ) {
            return loadOneWithPgClient(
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
          },
        },
      },
      Mutation: {
        plans: {
          createAssetUpload(
            _$root: Step,
            fieldArgs: TypedFieldArgs<MutationCreateAssetUploadArgs>,
          ) {
            return beginUploadPlan(fieldArgs, async (_client, row, params) => {
              const presigned = await getStorage().presignUpload(
                row.storage_key,
                storageUploadContentType(params.contentType),
              )
              return {
                assetId: row.id,
                method: presigned.method,
                url: presigned.url,
                headers: presigned.headers,
                expiresAt: presigned.expiresAt.toISOString(),
              }
            })
          },
          createAssetMultipartUpload(
            _$root: Step,
            fieldArgs: TypedFieldArgs<MutationCreateAssetUploadArgs>,
          ) {
            return beginUploadPlan(fieldArgs, async (client, row, params) => {
              const { uploadId } = await getStorage().createMultipartUpload(
                row.storage_key,
                storageUploadContentType(params.contentType),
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
            })
          },
          signAssetPart(
            _$root: Step,
            fieldArgs: TypedFieldArgs<MutationSignAssetPartArgs>,
          ) {
            return sideEffectWithPgClient(
              executor,
              [
                fieldArgs.getRaw('assetId'),
                fieldArgs.getRaw('uploadId'),
                fieldArgs.getRaw('partNumber'),
              ],
              async (client, [assetId, uploadId, partNumber]) => {
                assertStorageConfigured()
                assertPartNumber(partNumber)
                const info = await getAssetUploadInfo(client, assetId)
                assertPendingMultipart(info, uploadId)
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
          },
          completeAssetMultipartUpload(
            _$root: Step,
            fieldArgs: TypedFieldArgs<MutationCompleteAssetMultipartUploadArgs>,
          ) {
            return sideEffectWithPgClient(
              executor,
              [
                fieldArgs.getRaw('assetId'),
                fieldArgs.getRaw('uploadId'),
                fieldArgs.getRaw('parts'),
              ],
              async (client, [assetId, uploadId, parts]) => {
                assertStorageConfigured()
                assertParts(parts)
                const info = await getAssetUploadInfo(client, assetId)
                assertPendingMultipart(info, uploadId)
                await getStorage().completeMultipartUpload(
                  info.storage_key,
                  uploadId,
                  parts.map((part) => ({
                    partNumber: part.partNumber,
                    etag: part.etag,
                  })),
                )
                return { assetId }
              },
            )
          },
          abortAssetUpload(
            _$root: Step,
            fieldArgs: TypedFieldArgs<MutationAbortAssetUploadArgs>,
          ) {
            return sideEffectWithPgClient(
              executor,
              fieldArgs.getRaw('assetId'),
              async (client, assetId) => {
                assertStorageConfigured()
                const info = await getAssetUploadInfo(client, assetId)
                if (!info || info.state !== 'pending') throw uploadStateError()
                if (info.multipart_upload_id) {
                  await getStorage().abortMultipartUpload(
                    info.storage_key,
                    info.multipart_upload_id,
                  )
                }
                const row = await expireAssetUpload(client, assetId)
                return { assetId: row?.id ?? null }
              },
            )
          },
          finalizeAssetUpload(
            _$root: Step,
            fieldArgs: TypedFieldArgs<MutationFinalizeAssetUploadArgs>,
          ) {
            // The callback runs inside one wrapped transaction: throwing from
            // it would roll back the fail-transition and its cleanup job, so
            // the too-large outcome is returned as data and raised only after
            // the transaction committed.
            const $result = sideEffectWithPgClient(
              executor,
              fieldArgs.getRaw('assetId'),
              async (client, assetId) => {
                assertStorageConfigured()
                const info = await getAssetUploadInfo(client, assetId)
                if (!info) throw uploadStateError()
                if (info.state !== 'pending') {
                  const row = await markAssetUploaded(
                    client,
                    assetId,
                    null,
                    null,
                  )
                  return { assetId: row.id, tooLargeMaxBytes: null }
                }
                const stat = await getStorage().head(info.storage_key)
                if (!stat || stat.size <= 0) throw uploadStateError()
                const maxBytes = maxBytesForMime(info.content_type)
                if (maxBytes != null && stat.size > maxBytes) {
                  await failAssetUpload(client, assetId, 'too_large', true)
                  return { assetId, tooLargeMaxBytes: maxBytes }
                }
                const row = await markAssetUploaded(
                  client,
                  assetId,
                  stat.size,
                  stat.etag,
                )
                return { assetId: row.id, tooLargeMaxBytes: null }
              },
            )
            return sideEffect($result, (result) => {
              if (result.tooLargeMaxBytes != null) {
                throw tooLargeError(result.tooLargeMaxBytes)
              }
              return result
            })
          },
          retryAssetProcessing(
            _$root: Step,
            fieldArgs: TypedFieldArgs<MutationRetryAssetProcessingArgs>,
          ) {
            return sideEffectWithPgClient(
              executor,
              fieldArgs.getRaw('assetId'),
              async (client, assetId) => {
                const row = await retryAssetProcessing(client, assetId)
                return { assetId: row.id }
              },
            )
          },
        },
      },
      CreateAssetUploadPayload: { plans: { asset: assetFromResult } },
      CreateAssetMultipartUploadPayload: { plans: { asset: assetFromResult } },
      CompleteAssetMultipartUploadPayload: {
        plans: { asset: assetFromResult },
      },
      AbortAssetUploadPayload: { plans: { asset: assetFromResult } },
      FinalizeAssetUploadPayload: { plans: { asset: assetFromResult } },
      RetryAssetProcessingPayload: { plans: { asset: assetFromResult } },
    },
  }
}, 'AssetsPlugin')
