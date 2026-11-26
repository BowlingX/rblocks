import type { ApolloClient } from '@apollo/client'
import type { Body, Meta, UppyFile } from '@uppy/core'
import type { IntlShape } from 'react-intl'

import AwsS3, { type AwsS3Part, type UploadResult } from '@uppy/aws-s3'
import Uppy, { RestrictionError } from '@uppy/core'
import ThumbnailGenerator from '@uppy/thumbnail-generator'

import type {
  AssetUploadConfigQuery as AssetUploadConfigResult,
  CreateAssetReplacementUploadInput,
  CreateAssetUploadInput,
} from '#gql/graphql.js'

import {
  assetExtensionForMime,
  maxBytesByMimeType,
  resolveAssetMime,
  splitExtension,
} from '#cms/assets'
import { hasGraphQLErrorCode } from '#cms/tree-core/has-graphql-error-code.js'
import { nextOrderIndex } from '#cms/tree-order'
import { slugify } from '#editor/create-node/slugify.js'
import { ErrorCode } from '#errors'
import { errorMessages } from '#errors/error-messages.js'
import { extractErrorCode } from '#errors/extract-error-code.js'
import { formatBytes } from '#ui/format-bytes'

import { messages } from './create-asset-uppy.lang.js'
import {
  AbortAssetUploadMutation,
  AssetUploadPartsQuery,
  CompleteAssetMultipartUploadMutation,
  CreateAssetMultipartUploadMutation,
  CreateAssetReplacementMultipartUploadMutation,
  CreateAssetReplacementUploadMutation,
  CreateAssetUploadMutation,
  FinalizeAssetUploadMutation,
  SignAssetPartMutation,
} from './operations.js'

export type AssetUploadConfigValue =
  AssetUploadConfigResult['assetUploadConfig']

export interface AssetMeta extends Meta {
  assetId?: string
  serverErrorCode?: string
}

export interface AssetBody extends Body {
  key?: string
}

export type AssetUppy = Uppy<AssetMeta, AssetBody>
export type AssetUppyFile = UppyFile<AssetMeta, AssetBody>

export interface CreateAssetUppyOptions {
  client: ApolloClient
  config: AssetUploadConfigValue
  intl: IntlShape
  autoProceed?: boolean
  getParentId?: () => string | null
  getSeedOrderIndex?: () => string | null
  /** The asset whose file the one accepted upload replaces. Uploads add assets without it. */
  replaces?: string
}

const SLUG_RETRY_LIMIT = 3

function uploadInputFor(
  file: AssetUppyFile,
  slug: string,
  orderIndex: string,
  parentId: string | null,
) {
  const name = file.name ?? slug
  return {
    parentId,
    slug,
    name,
    filename: name,
    contentType: file.type,
    sizeBytes: String(file.size ?? 0),
    orderIndex,
  }
}

function allowedFileTypesFrom(config: AssetUploadConfigValue) {
  return config.acceptedTypes.flatMap(({ mimeType }) => {
    const extension = assetExtensionForMime(mimeType)
    return extension ? [mimeType, `.${extension}`] : [mimeType]
  })
}

function randomSlug(fileName: string) {
  const [stem, extension] = splitExtension(slugify(fileName) || 'file')
  return `${stem}-${Math.random().toString(36).slice(2, 8)}${extension}`
}

function nextSlug(usedSlugs: Set<string>, fileName: string, fileId: string) {
  const base = slugify(fileName) || fileId.slice(-8)
  const [stem, extension] = splitExtension(base)
  let candidate = base
  let counter = 2
  while (usedSlugs.has(candidate)) {
    candidate = `${stem}-${counter}${extension}`
    counter += 1
  }
  usedSlugs.add(candidate)
  return candidate
}

function withFreeSlug<TResult>(
  usedSlugs: Set<string>,
  file: AssetUppyFile,
  mutate: (slug: string) => Promise<TResult>,
) {
  const fileName = file.name ?? 'file'
  const attempt = async (count: number, slug: string): Promise<TResult> => {
    try {
      return await mutate(slug)
    } catch (error) {
      if (
        !hasGraphQLErrorCode(error, ErrorCode.SlugConflict) ||
        count >= SLUG_RETRY_LIMIT
      ) {
        throw error
      }
      return attempt(
        count + 1,
        count === SLUG_RETRY_LIMIT - 1
          ? randomSlug(fileName)
          : nextSlug(usedSlugs, fileName, file.id),
      )
    }
  }
  return attempt(0, nextSlug(usedSlugs, fileName, file.id))
}

interface StartedUpload {
  asset?: { rowId: string } | null
}

/** Where uploads go: registers the upload of a file, in one piece or in parts. */
interface UploadTarget {
  single: (
    file: AssetUppyFile,
  ) => Promise<
    (StartedUpload & { url: string; headers: unknown }) | null | undefined
  >
  multipart: (
    file: AssetUppyFile,
  ) => Promise<
    (StartedUpload & { uploadId: string; key: string }) | null | undefined
  >
}

function newAssetTarget(
  client: ApolloClient,
  { getParentId, getSeedOrderIndex }: CreateAssetUppyOptions,
): UploadTarget {
  const usedSlugs = new Set<string>()
  let lastOrderIndex: string | null = null

  function claimOrderIndex() {
    lastOrderIndex = nextOrderIndex(
      [getSeedOrderIndex?.(), lastOrderIndex].filter((key) => key != null),
    )
    return lastOrderIndex
  }

  function begin<TResult>(
    file: AssetUppyFile,
    mutate: (input: CreateAssetUploadInput) => Promise<TResult>,
  ) {
    const orderIndex = claimOrderIndex()
    const parentId = getParentId?.() ?? null
    return withFreeSlug(usedSlugs, file, (slug) =>
      mutate(uploadInputFor(file, slug, orderIndex, parentId)),
    )
  }

  return {
    single: (file) =>
      begin(file, (input) =>
        client
          .mutate({ mutation: CreateAssetUploadMutation, variables: { input } })
          .then(({ data }) => data?.createAssetUpload),
      ),
    multipart: (file) =>
      begin(file, (input) =>
        client
          .mutate({
            mutation: CreateAssetMultipartUploadMutation,
            variables: { input },
          })
          .then(({ data }) => data?.createAssetMultipartUpload),
      ),
  }
}

function replacementTarget(
  client: ApolloClient,
  assetId: string,
): UploadTarget {
  const inputFor = (
    file: AssetUppyFile,
  ): CreateAssetReplacementUploadInput => ({
    assetId,
    filename: file.name ?? 'file',
    contentType: file.type,
    sizeBytes: String(file.size ?? 0),
  })
  return {
    single: (file) =>
      client
        .mutate({
          mutation: CreateAssetReplacementUploadMutation,
          variables: { input: inputFor(file) },
        })
        .then(({ data }) => data?.createAssetReplacementUpload),
    multipart: (file) =>
      client
        .mutate({
          mutation: CreateAssetReplacementMultipartUploadMutation,
          variables: { input: inputFor(file) },
        })
        .then(({ data }) => data?.createAssetReplacementMultipartUpload),
  }
}

function uploadStartHandlers(
  uppy: AssetUppy,
  target: UploadTarget,
  abortAsset: AbortAsset,
) {
  async function start<TResult extends StartedUpload>(
    file: AssetUppyFile,
    register: (file: AssetUppyFile) => Promise<TResult | null | undefined>,
  ) {
    await abortAsset(uppy.getFile(file.id)?.meta.assetId)
    const result = await register(file)
    const assetId = result?.asset?.rowId
    if (!result || !assetId) throw new Error('The upload was not registered')
    if (!uppy.getFile(file.id)) {
      await abortAsset(assetId)
      throw new Error('The upload was cancelled')
    }
    uppy.setFileMeta(file.id, { assetId })
    return result
  }

  return {
    async getUploadParameters(file: AssetUppyFile) {
      const result = await start(file, target.single)
      return {
        method: 'PUT' as const,
        url: result.url,
        headers: result.headers as Record<string, string>,
      }
    },
    async createMultipartUpload(file: AssetUppyFile) {
      const result = await start(file, target.multipart)
      return { uploadId: result.uploadId, key: result.key }
    },
  }
}

interface PartUpload {
  key: string
  uploadId: string
}

function multipartPartHandlers(client: ApolloClient) {
  return {
    async signPart(
      _file: AssetUppyFile,
      { key, uploadId, partNumber }: PartUpload & { partNumber: number },
    ) {
      const { data } = await client.mutate({
        mutation: SignAssetPartMutation,
        variables: { assetId: key, uploadId, partNumber },
      })
      if (!data?.signAssetPart) throw new Error('signAssetPart failed')
      return { url: data.signAssetPart.url }
    },
    async listParts(_file: AssetUppyFile, { key, uploadId }: UploadResult) {
      if (!uploadId) return []
      const { data } = await client.query({
        query: AssetUploadPartsQuery,
        variables: { assetId: key, uploadId },
        fetchPolicy: 'network-only',
      })
      return (data?.assetUploadParts ?? []).map((part) => ({
        PartNumber: part.partNumber,
        Size: Number(part.size),
        ETag: part.etag,
      }))
    },
    async completeMultipartUpload(
      _file: AssetUppyFile,
      { key, uploadId, parts }: PartUpload & { parts: AwsS3Part[] },
    ) {
      const { data } = await client.mutate({
        mutation: CompleteAssetMultipartUploadMutation,
        variables: {
          assetId: key,
          uploadId,
          parts: parts.map((part) => ({
            partNumber: part.PartNumber ?? 0,
            etag: part.ETag ?? '',
          })),
        },
      })
      if (!data?.completeAssetMultipartUpload) {
        throw new Error('completeAssetMultipartUpload failed')
      }
      return {}
    },
  }
}

function uppyLocale(intl: IntlShape) {
  return {
    strings: {
      youCanOnlyUploadFileTypes: intl.formatMessage(
        errorMessages.ASSET_MIME_FORBIDDEN,
      ),
      noDuplicates: intl.formatMessage(messages.duplicateFile, {
        fileName: '%{fileName}',
      }),
    },
    pluralize: (count: number) => (count === 1 ? 0 : 1),
  }
}

function fileSizeGuard(config: AssetUploadConfigValue, intl: IntlShape) {
  const maxBytesByMime = maxBytesByMimeType(config.acceptedTypes)
  return (file: AssetUppyFile) => {
    const type = resolveAssetMime(file.type, file.name)
    const maxBytes = maxBytesByMime.get(type) ?? Infinity
    if ((file.size ?? 0) > maxBytes) {
      throw new RestrictionError(
        intl.formatMessage(messages.fileTooLarge, {
          name: file.name,
          max: formatBytes(intl, maxBytes),
        }),
      )
    }
    return { ...file, type }
  }
}

type AbortAsset = (assetId: string | undefined) => Promise<void>

function bindUploadLifecycle(uppy: AssetUppy, client: ApolloClient) {
  const handledAssetIds = new Set<string>()
  const abortAsset: AbortAsset = async (assetId) => {
    if (!assetId || handledAssetIds.has(assetId)) return
    handledAssetIds.add(assetId)
    await client
      .mutate({ mutation: AbortAssetUploadMutation, variables: { assetId } })
      .catch(() => {})
  }
  uppy.on('upload-error', (file, error) => {
    if (!file) return
    uppy.setFileMeta(file.id, {
      serverErrorCode: extractErrorCode(error) ?? 'generic',
    })
  })
  uppy.on('upload-success', (file) => {
    const assetId = file?.meta.assetId
    if (!file || !assetId) return
    handledAssetIds.add(assetId)
    client
      .mutate({
        mutation: FinalizeAssetUploadMutation,
        variables: { assetId },
      })
      .catch((error: unknown) => {
        handledAssetIds.delete(assetId)
        if (!uppy.getFile(file.id)) {
          abortAsset(assetId)
          return
        }
        const code = extractErrorCode(error)
        uppy.setFileMeta(file.id, { serverErrorCode: code ?? 'generic' })
        uppy.setFileState(file.id, {
          error:
            error instanceof Error ? error.message : 'Finalize upload failed',
        })
      })
  })
  uppy.on('file-removed', (file) => {
    abortAsset(file.meta.assetId)
  })
  return abortAsset
}

export function createAssetUppy(options: CreateAssetUppyOptions) {
  const { client, config, intl, autoProceed = true, replaces } = options
  const uppy: AssetUppy = new Uppy<AssetMeta, AssetBody>({
    id: replaces ? `replace-${replaces}` : 'uppy',
    autoProceed,
    locale: uppyLocale(intl),
    restrictions: {
      allowedFileTypes: allowedFileTypesFrom(config),
      maxNumberOfFiles: replaces ? 1 : null,
    },
    onBeforeFileAdded: fileSizeGuard(config, intl),
  })
  const abortAsset = bindUploadLifecycle(uppy, client)
  const target = replaces
    ? replacementTarget(client, replaces)
    : newAssetTarget(client, options)

  if (!replaces) {
    uppy.use(ThumbnailGenerator, {
      thumbnailWidth: 320,
      waitForThumbnailsBeforeUpload: false,
    })
  }

  uppy.use(AwsS3, {
    shouldUseMultipart: (file) => (file.size ?? 0) > 100 * 1024 * 1024,
    ...uploadStartHandlers(uppy, target, abortAsset),
    ...multipartPartHandlers(client),
    abortMultipartUpload: (_file, { key }) => abortAsset(key),
  })

  return uppy
}
