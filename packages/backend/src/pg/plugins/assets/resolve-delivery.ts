import {
  assetVariantKey,
  type ImgproxyOptions,
  parseImgproxyOptions,
  resolveDeliveryWidths,
  width,
} from '@rblocks/core/cms/assets'
import { loadOneWithPgClient } from 'postgraphile/@dataplan/pg'
import { access, context, type Step } from 'postgraphile/grafast'
import { extendSchema } from 'postgraphile/utils'

import type {
  AssetDeliveryRequest,
  ImageDeliveryInput,
  QueryAssetDeliveryArgs,
  QueryAssetPreviewsArgs,
} from '#gql-types.js'

import { isReadyImage, toDownloadUrl } from '#lib/assets/delivery.js'
import { buildImgproxyUrl, isImgproxyConfigured } from '#lib/assets/imgproxy.js'

import type { TypedFieldArgs } from '../../types.js'

import { resolveDeliveryTypeDefs } from './resolve-delivery.typedefs.js'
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
  transform: string | null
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

/** One asset plus one edit chain: the unit a rendition set is built for. */
interface DeliveryVariant {
  id: string
  transform: string | null
  options: ImgproxyOptions
}

const MAX_DELIVERY_REQUESTS = 500

/** Dedupes `(id, transform)` pairs, keeping first-occurrence order. */
function deliveryVariants(
  requests: readonly (AssetDeliveryRequest | null | undefined)[],
) {
  if (requests.length > MAX_DELIVERY_REQUESTS) {
    throw new Error(
      `assetDelivery takes at most ${MAX_DELIVERY_REQUESTS} requests`,
    )
  }
  const variants = new Map<string, DeliveryVariant>()
  for (const request of requests) {
    if (!request?.id) continue
    const transform = request.transform || null
    // Skip a transform outside the signing allowlist rather than fail the
    // query: one corrupt stored value must not blank the page.
    const options = parseImgproxyOptions(transform ?? '')
    if (!options) continue
    const key = assetVariantKey(request.id, transform)
    if (!variants.has(key)) {
      variants.set(key, { id: request.id, transform, options })
    }
  }
  return [...variants.values()]
}

function toDeliveryRow(
  row: AssetDeliveryRow,
  variant: DeliveryVariant,
  widths: number[],
  base: ImgproxyOptions,
  origin: string | null | undefined,
): AssetDeliveryOut {
  const { src, sources } = isReadyImage(row.state, row.category)
    ? buildSources(
        row.storage_key,
        widths,
        new Map([...base, ...variant.options]),
      )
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
    transform: variant.transform,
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
  transform: accessor('transform'),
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
    typeDefs: resolveDeliveryTypeDefs,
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
                fieldArgs.getRaw('requests'),
                fieldArgs.getRaw('image'),
                context().get('requestOrigin'),
              ],
              (client, batch) =>
                Promise.all(
                  batch.map(async ([requests, image, origin]) => {
                    const { widths, base } = parseDeliveryInput(image)
                    const variants = deliveryVariants(requests ?? [])
                    const rows = await assetDeliveryRows(client, [
                      ...new Set(variants.map((variant) => variant.id)),
                    ])
                    const byId = new Map(rows.map((row) => [row.id, row]))
                    return variants.flatMap((variant) => {
                      const row = byId.get(variant.id)
                      return row
                        ? [toDeliveryRow(row, variant, widths, base, origin)]
                        : []
                    })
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
