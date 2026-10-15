import {
  assetVariantKey,
  type ImgproxyOptions,
  parseImgproxyOptions,
  resolveDeliveryWidths,
  width,
} from '@rblocks/core/cms/assets'
import {
  listOfCodec,
  loadOneWithPgClient,
  type PgClient,
  TYPES,
} from 'postgraphile/@dataplan/pg'
import { access, context, type Step } from 'postgraphile/grafast'
import { sql } from 'postgraphile/pg-sql2'
import { extendSchema } from 'postgraphile/utils'

import type {
  AssetDeliveryRequest,
  ImageDeliveryInput,
  QueryAssetDeliveryArgs,
  QueryAssetPreviewsArgs,
} from '#gql-types.js'
import type {
  AssetDeliveryRow as AssetDeliveryRowType,
  AssetDeliverySource,
} from '#gql-types.js'
import type { TypedFieldArgs } from '#pg/types.js'

import { isReadyImage, toDownloadUrl } from '#lib/assets/delivery.js'
import { isImgproxyConfigured, renditionSigner } from '#lib/assets/imgproxy.js'

import { resolveDeliveryTypeDefs } from './resolve-delivery.typedefs.js'
import { assetDeliveryRows, type AssetDeliveryRow } from './sql.js'

// The rows this resolver returns, as the schema next door declares them.
type AssetDeliverySourceOut = Omit<AssetDeliverySource, '__typename'>
type AssetDeliveryOut = Omit<AssetDeliveryRowType, '__typename'>

const NO_SOURCES = { src: null, sources: [] }

function buildSources(
  sign: ReturnType<typeof renditionSigner>,
  widths: number[],
  base: ImgproxyOptions,
): { src: string | null; sources: AssetDeliverySourceOut[] } {
  if (!isImgproxyConfigured()) return NO_SOURCES
  const sources = widths.map((w) => ({
    width: w,
    url: sign(new Map(base).set('w', width(w))),
  }))
  return { src: sources.at(-1)?.url ?? null, sources }
}

const MAX_DELIVERY_WIDTHS = 16

// Aliases repeat the field, so the cap holds per operation rather than per call.
const MAX_RENDITIONS_PER_OPERATION = 20_000

export interface DeliveryBudget {
  renditions: number
}

export function deliveryBudget(): DeliveryBudget {
  return { renditions: MAX_RENDITIONS_PER_OPERATION }
}

function spendRenditions(budget: DeliveryBudget | undefined, count: number) {
  if (!budget) return
  budget.renditions -= count
  if (budget.renditions < 0) {
    throw new Error(
      `assetDelivery signs at most ${MAX_RENDITIONS_PER_OPERATION} renditions per operation`,
    )
  }
}

function parseDeliveryInput(image: ImageDeliveryInput | null | undefined): {
  widths: number[]
  base: ImgproxyOptions
} {
  if ((image?.widths?.length ?? 0) > MAX_DELIVERY_WIDTHS) {
    throw new Error(`assetDelivery takes at most ${MAX_DELIVERY_WIDTHS} widths`)
  }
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
  const sign = renditionSigner(row, 'delivery', variant.options)
  const { src, sources } = isReadyImage(row.state, row.category)
    ? buildSources(sign, widths, new Map([...base, ...variant.options]))
    : NO_SOURCES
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
    caption: row.caption,
    customMetadata: row.custom_metadata,
    transform: variant.transform,
  }
}

async function deliveryRowsFor(
  client: PgClient,
  requests: readonly (AssetDeliveryRequest | null | undefined)[],
  image: ImageDeliveryInput | null | undefined,
  origin: string | null | undefined,
  budget: DeliveryBudget | undefined,
) {
  const { widths, base } = parseDeliveryInput(image)
  const variants = deliveryVariants(requests)
  spendRenditions(budget, variants.length * widths.length)
  const rows = await assetDeliveryRows(client, [
    ...new Set(variants.map((variant) => variant.id)),
  ])
  const byId = new Map(rows.map((row) => [row.id, row]))
  return variants.flatMap((variant) => {
    const row = byId.get(variant.id)
    return row ? [toDeliveryRow(row, variant, widths, base, origin)] : []
  })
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
  caption: accessor('caption'),
  customMetadata: accessor('customMetadata'),
  transform: accessor('transform'),
}

const sourcePlans = {
  width: accessor('width'),
  url: accessor('url'),
}

const UUID_LIST = listOfCodec(TYPES.uuid)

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
                context().get('deliveryBudget'),
              ],
              (client, batch) =>
                Promise.all(
                  batch.map(([requests, image, origin, budget]) =>
                    deliveryRowsFor(
                      client,
                      requests ?? [],
                      image,
                      origin,
                      budget,
                    ),
                  ),
                ),
            )
          },
          assetPreviews(
            _$root: Step,
            fieldArgs: TypedFieldArgs<QueryAssetPreviewsArgs>,
          ) {
            const $assets = assetResource.find()
            const $ids = $assets.placeholder(fieldArgs.getRaw('ids'), UUID_LIST)
            $assets.where(sql`${$assets.alias}.id = any(${$ids})`)
            $assets.where(sql`${$assets.alias}.deleted_at is null`)
            return $assets.items()
          },
        },
      },
      AssetDeliveryRow: { plans: deliveryPlans },
      AssetDeliverySource: { plans: sourcePlans },
    },
  }
}, 'AssetResolveDeliveryPlugin')
