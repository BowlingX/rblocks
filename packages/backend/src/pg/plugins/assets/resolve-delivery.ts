import {
  type ImgproxyOptions,
  parseImgproxyOptions,
  resolveDeliveryWidths,
  width,
} from '@rblocks/core/cms/assets'
import { loadOneWithPgClient } from 'postgraphile/@dataplan/pg'
import { access, context, type Step } from 'postgraphile/grafast'
import { extendSchema, gql } from 'postgraphile/utils'

import type {
  ImageDeliveryInput,
  QueryAssetDeliveryArgs,
  QueryAssetPreviewsArgs,
} from '#gql-types.js'

import { isReadyImage, toDownloadUrl } from '#lib/assets/delivery.js'
import { buildImgproxyUrl, isImgproxyConfigured } from '#lib/assets/imgproxy.js'

import type { TypedFieldArgs } from '../../types.js'

import {
  assetDeliveryRows,
  assetPreviewRows,
  type AssetDeliveryRow,
  type AssetPreviewRow,
} from './sql.js'

interface AssetDeliverySourceOut {
  width: number
  url: string
}

interface AssetDeliveryOut {
  id: string
  kind: string
  mimeType: string | null
  width: number | null
  height: number | null
  thumbhash: string | null
  src: string | null
  sources: AssetDeliverySourceOut[]
  downloadUrl: string | null
  altText: string | null
  customMetadata: unknown
}

interface AssetPreviewOut {
  id: string
  name: string | null
  kind: string
  state: string
  mimeType: string | null
  width: number | null
  height: number | null
  thumbhash: string | null
  altText: string | null
  customMetadata: unknown
}

function buildSources(
  storageKey: string,
  widths: number[],
  base: ImgproxyOptions,
): { src: string | null; sources: AssetDeliverySourceOut[] } {
  if (!isImgproxyConfigured()) return { src: null, sources: [] }
  const sources = widths.map((w) => ({
    width: w,
    url: buildImgproxyUrl(storageKey, new Map(base).set('w', width(w))),
  }))
  return { src: sources.at(-1)?.url ?? null, sources }
}

function parseDeliveryInput(image: ImageDeliveryInput | null | undefined): {
  widths: number[]
  base: ImgproxyOptions
} {
  const base = parseImgproxyOptions(image?.transform ?? '')
  if (!base) throw new Error('Invalid image transform options')
  return {
    widths: resolveDeliveryWidths({ widths: image?.widths ?? undefined }),
    base,
  }
}

function toDeliveryRow(
  row: AssetDeliveryRow,
  widths: number[],
  base: ImgproxyOptions,
  origin: string | null | undefined,
): AssetDeliveryOut {
  const { src, sources } = isReadyImage(row.state, row.category)
    ? buildSources(row.storage_key, widths, base)
    : { src: null, sources: [] }
  return {
    id: row.id,
    kind: row.category,
    mimeType: row.content_type,
    width: row.width,
    height: row.height,
    thumbhash: row.thumbhash,
    src,
    sources,
    downloadUrl: toDownloadUrl(origin, row.id, row.state),
    altText: row.alt_text,
    customMetadata: row.custom_metadata,
  }
}

function toPreviewRow(row: AssetPreviewRow): AssetPreviewOut {
  return {
    id: row.id,
    name: row.name,
    kind: row.category,
    state: row.state,
    mimeType: row.content_type,
    width: row.width,
    height: row.height,
    thumbhash: row.thumbhash,
    altText: row.alt_text,
    customMetadata: row.custom_metadata,
  }
}

function accessor(key: string) {
  return ($source: Step) => access($source, key)
}

const deliveryPlans = {
  id: accessor('id'),
  kind: accessor('kind'),
  mimeType: accessor('mimeType'),
  width: accessor('width'),
  height: accessor('height'),
  thumbhash: accessor('thumbhash'),
  src: accessor('src'),
  sources: accessor('sources'),
  downloadUrl: accessor('downloadUrl'),
  altText: accessor('altText'),
  customMetadata: accessor('customMetadata'),
}

const sourcePlans = {
  width: accessor('width'),
  url: accessor('url'),
}

const previewPlans = {
  id: accessor('id'),
  name: accessor('name'),
  kind: accessor('kind'),
  state: accessor('state'),
  mimeType: accessor('mimeType'),
  width: accessor('width'),
  height: accessor('height'),
  thumbhash: accessor('thumbhash'),
  altText: accessor('altText'),
  customMetadata: accessor('customMetadata'),
}

export const AssetResolveDeliveryPlugin = extendSchema((build) => {
  const assetResource = build.input.pgRegistry.pgResources['asset']
  if (!assetResource) throw new Error('pgResource missing for asset')
  const executor = assetResource.executor

  return {
    typeDefs: gql`
      input ImageDeliveryInput {
        """
        Responsive widths (px). The largest becomes the default \`src\`; all
        become \`sources\` entries. Defaults to a standard responsive set.
        """
        widths: [Int!]
        """
        Raw imgproxy processing options applied to every rendition (e.g.
        \`rs:fill:0:400/q:80\`), validated against the transform modifier
        schemas server-side. A per-rendition \`w:\` segment is appended after
        these, and the output format defaults to \`f:webp\` when no format
        option is given. Invalid options fail the request.
        """
        transform: String
      }

      type AssetDeliverySource {
        """
        Target width in pixels of this rendition.
        """
        width: Int!
        """
        Imgproxy-signed URL for this width. Safe to embed in public pages.
        """
        url: String!
      }

      type AssetDeliveryRow {
        id: UUID!
        """
        Media category of the asset (image, video or other).
        """
        kind: AssetCategory!
        """
        Detected MIME type. Null before processing.
        """
        mimeType: String
        """
        Intrinsic pixel width. Null for non-images or before processing.
        """
        width: Int
        """
        Intrinsic pixel height. Null for non-images or before processing.
        """
        height: Int
        """
        Base64 ThumbHash placeholder. Null before processing.
        """
        thumbhash: String
        """
        Default (largest) imgproxy-signed rendition URL. Null unless the asset
        is a ready image and image delivery is configured.
        """
        src: String
        """
        One imgproxy-signed rendition URL per requested width, ascending. Empty
        unless the asset is a ready image and image delivery is configured.
        """
        sources: [AssetDeliverySource!]!
        """
        Stable public download URL of the original file. Null until the upload
        is verified or when storage is not configured.
        """
        downloadUrl: String
        """
        Alternative text as stored on the asset. Null when unset.
        """
        altText: String
        """
        App-defined metadata JSON stored on the asset.
        """
        customMetadata: JSON
      }

      type AssetPreview {
        id: UUID!
        """
        Display name of the asset's tree node. Null when the asset is not
        placed in the tree.
        """
        name: String
        kind: AssetCategory!
        """
        Processing state. Only ready assets carry dimensions and a
        thumbhash, and only ready images are delivered.
        """
        state: AssetState!
        """
        Detected MIME type. Null before processing.
        """
        mimeType: String
        width: Int
        height: Int
        thumbhash: String
        altText: String
        customMetadata: JSON
      }

      extend type Query {
        """
        Resolves a batch of assets to imgproxy-signed, secret-free delivery
        rows for static rendering. Unknown and soft-deleted ids are skipped, so
        the result may be shorter than \`ids\`; callers map back by \`id\`.
        \`src\`/\`sources\` are populated only for ready image assets.
        """
        assetDelivery(
          ids: [UUID!]!
          image: ImageDeliveryInput
        ): [AssetDeliveryRow!]!

        """
        Resolves a batch of assets to lightweight previews (tree node name plus
        layout hints and mutable metadata) for the picker and editor
        enrichment. Unknown and soft-deleted ids are skipped.
        """
        assetPreviews(ids: [UUID!]!): [AssetPreview!]!
      }
    `,
    objects: {
      Query: {
        plans: {
          assetDelivery(
            _$root: Step,
            fieldArgs: TypedFieldArgs<QueryAssetDeliveryArgs>,
          ) {
            return loadOneWithPgClient(
              executor,
              [
                fieldArgs.getRaw('ids'),
                fieldArgs.getRaw('image'),
                context().get('requestOrigin'),
              ],
              (client, batch) =>
                Promise.all(
                  batch.map(async ([ids, image, origin]) => {
                    const { widths, base } = parseDeliveryInput(image)
                    const rows = await assetDeliveryRows(client, ids ?? [])
                    return rows.map((row) =>
                      toDeliveryRow(row, widths, base, origin),
                    )
                  }),
                ),
            )
          },
          assetPreviews(
            _$root: Step,
            fieldArgs: TypedFieldArgs<QueryAssetPreviewsArgs>,
          ) {
            return loadOneWithPgClient(
              executor,
              fieldArgs.getRaw('ids'),
              (client, batch) =>
                Promise.all(
                  batch.map(async (ids) => {
                    const rows = await assetPreviewRows(client, ids ?? [])
                    return rows.map((row) => toPreviewRow(row))
                  }),
                ),
            )
          },
        },
      },
      AssetDeliveryRow: { plans: deliveryPlans },
      AssetDeliverySource: { plans: sourcePlans },
      AssetPreview: { plans: previewPlans },
    },
  }
}, 'AssetResolveDeliveryPlugin')
