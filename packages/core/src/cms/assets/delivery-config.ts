import type { AssetCategory } from '#gql/graphql.js'

export type AssetKind = AssetCategory

/**
 * A source of raw imgproxy processing options, e.g. an {@link ImgproxyTransform}
 * from `imgproxyTransform()` (whose `build()` returns the options string) or
 * the string itself (`'rs:fill:0:400/q:80'`).
 */
export type ImageTransformInput = string | { build(): string }

/** How image assets are rendered for a given field, in editor and static delivery alike. */
export interface ImageDeliveryConfig {
  /** Responsive widths (px). The largest becomes the default `src`; all become `srcset` entries. */
  widths?: number[]
  /**
   * Raw imgproxy processing options applied to every rendition, validated
   * against the transform modifier schemas server-side. A per-rendition `w:`
   * segment is appended after these, so it wins over any width set here.
   */
  transform?: string
}

export interface AssetDeliveryConfig {
  image?: ImageDeliveryConfig
}

export const DEFAULT_IMAGE_DELIVERY_WIDTHS = [640, 1280, 1920]

/** Asset delivery requests the backend serves in one `assetDelivery` call. */
export const MAX_ASSET_DELIVERY_REQUESTS = 500

export function serializeImageTransform(
  transform: ImageTransformInput | undefined,
) {
  if (transform == null) return
  return typeof transform === 'string' ? transform : transform.build()
}

/** The authoring shape of {@link ImageDeliveryConfig}: `transform` also accepts a builder. */
export type ImageDeliveryConfigInput = Omit<
  ImageDeliveryConfig,
  'transform'
> & {
  transform?: ImageTransformInput
}

export function serializeImageDeliveryConfig(
  image: ImageDeliveryConfigInput | undefined,
) {
  return (
    image && { ...image, transform: serializeImageTransform(image.transform) }
  )
}
