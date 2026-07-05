import type { ApolloClient } from '@apollo/client'
import type { Body, Meta, UppyFile } from '@uppy/core'
import type { IntlShape } from 'react-intl'

import AwsS3 from '@uppy/aws-s3'
import Uppy, { RestrictionError } from '@uppy/core'
import ThumbnailGenerator from '@uppy/thumbnail-generator'
import { generateKeyBetween } from 'fractional-indexing'

import type { AssetUploadConfigQuery as AssetUploadConfigResult } from '#gql/graphql.js'

import { assetCategoryForMime } from '#cms/assets'
import { hasGraphQLErrorCode } from '#cms/tree-core/has-graphql-error-code.js'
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
}

const SLUG_RETRY_LIMIT = 3

function splitExtension(slug: string): [string, string] {
  const dot = slug.lastIndexOf('.')
  if (dot <= 0) return [slug, '']
  return [slug.slice(0, dot), slug.slice(dot)]
}

interface AssetUploadInput {
  parentId: string | null
  slug: string
  name: string
  filename: string
  contentType: string
  sizeBytes: string
  orderIndex: string
}

function uploadInputFor(
  file: AssetUppyFile,
  slug: string,
  orderIndex: string,
  parentId: string | null,
): AssetUploadInput {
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

function maxBytesForMimeFrom(
  config: AssetUploadConfigValue,
  mime: string,
): number | null {
  if (mime === 'image/svg+xml') return Number(config.maxBytesSvg)
  const category = assetCategoryForMime(mime)
  if (category === 'image') return Number(config.maxBytesImage)
  if (category === 'video') return Number(config.maxBytesVideo)
  if (category === 'other') return Number(config.maxBytesOther)
  return null
}

export function createAssetUppy({
  client,
  config,
  intl,
  autoProceed = true,
  getParentId,
  getSeedOrderIndex,
}: CreateAssetUppyOptions): AssetUppy {
  const usedSlugs = new Set<string>()
  const handledAssetIds = new Set<string>()
  let lastOrderIndex: string | null = null

  function nextSlug(fileName: string, fileId: string): string {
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

  function nextOrderIndex(): string {
    const seed = getSeedOrderIndex?.() ?? null
    const after =
      seed !== null && (lastOrderIndex === null || seed > lastOrderIndex)
        ? seed
        : lastOrderIndex
    lastOrderIndex = generateKeyBetween(after, null)
    return lastOrderIndex
  }

  function randomSlug(fileName: string): string {
    const [stem, extension] = splitExtension(slugify(fileName) || 'file')
    return `${stem}-${Math.random().toString(36).slice(2, 8)}${extension}`
  }

  async function createAsset<TResult>(
    file: AssetUppyFile,
    mutate: (input: AssetUploadInput) => Promise<TResult>,
  ): Promise<TResult> {
    const fileName = file.name ?? 'file'
    const orderIndex = nextOrderIndex()
    const parentId = getParentId?.() ?? null
    let slug = nextSlug(fileName, file.id)
    for (let attempt = 0; ; attempt += 1) {
      try {
        // oxlint-disable-next-line no-await-in-loop
        return await mutate(uploadInputFor(file, slug, orderIndex, parentId))
      } catch (error) {
        if (
          !hasGraphQLErrorCode(error, ErrorCode.SlugConflict) ||
          attempt >= SLUG_RETRY_LIMIT
        ) {
          throw error
        }
        slug =
          attempt === SLUG_RETRY_LIMIT - 1
            ? randomSlug(fileName)
            : nextSlug(fileName, file.id)
      }
    }
  }

  function rememberAsset(file: AssetUppyFile, assetId: string) {
    uppy.setFileMeta(file.id, { assetId })
  }

  function abortAsset(assetId: string | undefined) {
    if (!assetId || handledAssetIds.has(assetId)) return
    handledAssetIds.add(assetId)
    client
      .mutate({ mutation: AbortAssetUploadMutation, variables: { assetId } })
      .catch(() => {})
  }

  const uppy: AssetUppy = new Uppy<AssetMeta, AssetBody>({
    autoProceed,
    locale: {
      strings: {
        youCanOnlyUploadFileTypes: intl.formatMessage(
          errorMessages.ASSET_MIME_FORBIDDEN,
        ),
        noDuplicates: intl.formatMessage(messages.duplicateFile, {
          fileName: '%{fileName}',
        }),
      },
      pluralize: (count) => (count === 1 ? 0 : 1),
    },
    restrictions: {
      allowedFileTypes: [...config.acceptedMimeTypes],
    },
    onBeforeFileAdded(file) {
      const maxBytes = maxBytesForMimeFrom(config, file.type)
      if (maxBytes != null && (file.size ?? 0) > maxBytes) {
        throw new RestrictionError(
          intl.formatMessage(messages.fileTooLarge, {
            name: file.name,
            max: formatBytes(intl, maxBytes),
          }),
        )
      }
      return true
    },
  })

  uppy.use(ThumbnailGenerator, {
    thumbnailWidth: 320,
    waitForThumbnailsBeforeUpload: false,
  })

  uppy.use(AwsS3, {
    shouldUseMultipart: (file) => (file.size ?? 0) > 100 * 1024 * 1024,
    async getUploadParameters(file) {
      const result = await createAsset(file, async (input) => {
        const { data } = await client.mutate({
          mutation: CreateAssetUploadMutation,
          variables: { input },
        })
        return data?.createAssetUpload
      })
      const assetId = result?.asset?.rowId
      if (!result || !assetId) {
        throw new Error('createAssetUpload returned no payload')
      }
      rememberAsset(file, assetId)
      return {
        method: 'PUT',
        url: result.url,
        headers: result.headers as Record<string, string>,
      }
    },
    async createMultipartUpload(file) {
      const result = await createAsset(file, async (input) => {
        const { data } = await client.mutate({
          mutation: CreateAssetMultipartUploadMutation,
          variables: { input },
        })
        return data?.createAssetMultipartUpload
      })
      const assetId = result?.asset?.rowId
      if (!result || !assetId) {
        throw new Error('createAssetMultipartUpload returned no payload')
      }
      rememberAsset(file, assetId)
      return { uploadId: result.uploadId, key: result.key }
    },
    async signPart(_file, { key, uploadId, partNumber }) {
      const { data } = await client.mutate({
        mutation: SignAssetPartMutation,
        variables: { assetId: key, uploadId, partNumber },
      })
      if (!data?.signAssetPart) throw new Error('signAssetPart failed')
      return { url: data.signAssetPart.url }
    },
    async listParts(_file, { key, uploadId }) {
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
    async completeMultipartUpload(_file, { key, uploadId, parts }) {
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
    abortMultipartUpload(_file, { key }) {
      abortAsset(key)
    },
  })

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

  return uppy
}
